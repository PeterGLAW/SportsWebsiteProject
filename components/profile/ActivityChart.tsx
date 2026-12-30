"use client";

import { useEffect, useRef, useState } from "react";
import { useTheme } from "@/contexts/ThemeContext";

// ── Types matching the shape returned by GET /api/users/[username]/activity ──

type DayActivity = {
    date: string;     // "YYYY-MM-DD"
    posts: number;    // top-level posts authored that day (parentId IS NULL)
    comments: number; // replies authored that day (parentId IS NOT NULL)
    total: number;    // posts + comments
};

type ActivityResponse = {
    username: string;
    startDate: string;
    endDate: string;
    activity: DayActivity[]; // one entry per calendar day in the range
};

// ── SVG coordinate system ─────────────────────────────────────────────────────
//
// The chart is drawn in a fixed logical coordinate space (700 × 200 units).
// The SVG element uses viewBox="0 0 700 200" with width="100%", so the browser
// scales the whole drawing to fit whatever pixel width the container has.
// This means all coordinates below are in logical units — not real pixels.
//
//   SVG_W / SVG_H  : total canvas size in logical units
//   PAD            : whitespace reserved around the chart area so that axis
//                    labels and tick text are not clipped by the SVG boundary
//     top    20    : room above the tallest bar
//     right  20    : room to the right of the last bar
//     bottom 48    : room below the x-axis for date labels (two lines of ~10px
//                    text plus a small gap between the baseline and the label)
//     left   36    : room to the left of the y-axis for numeric tick labels
//                    (two-digit numbers at fontSize 11 need ~22px + 6px gap
//                     between label and axis = ~28px; 36 gives comfortable margin)
//   CW / CH        : the inner chart rectangle where bars are actually drawn

const SVG_W = 700;
const SVG_H = 200;
const PAD = { top: 20, right: 20, bottom: 48, left: 36 };
const CW = SVG_W - PAD.left - PAD.right; // inner chart width  (644 logical units)
const CH = SVG_H - PAD.top - PAD.bottom; // inner chart height (132 logical units)

export default function ActivityChart({ username }: { username: string }) {
    const [data, setData] = useState<DayActivity[] | null>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    // Which day the user is currently hovering over (null = no hover)
    const [hoveredDay, setHoveredDay] = useState<DayActivity | null>(null);

    // Pixel X position of the tooltip relative to the container div.
    // Stored separately from hoveredDay because it requires a DOM measurement
    // (getBoundingClientRect) that can only be done inside an event handler.
    const [tooltipX, setTooltipX] = useState(0);

    // Ref to the outermost <div> so we can measure its rendered pixel width
    // and convert logical SVG coordinates back to real pixel positions for
    // the absolutely-positioned tooltip.
    const containerRef = useRef<HTMLDivElement>(null);

    const { theme } = useTheme();

    // ── Data fetching ─────────────────────────────────────────────────────────
    // Runs once when the component mounts (or when the username prop changes).
    // No date params are passed, so the API defaults to the last 30 days.
    useEffect(() => {
        const fetchActivity = async () => {
            try {
                const res = await fetch(`/api/users/${username}/activity`);
                const json: ActivityResponse = await res.json();
                if (!res.ok) {
                    setError("Failed to load activity");
                } else {
                    // The API does not guarantee ordering, so sort ascending by
                    // date string.  "YYYY-MM-DD" strings sort lexicographically
                    // the same way they sort chronologically.
                    const sorted = [...json.activity].sort((a, b) =>
                        a.date.localeCompare(b.date)
                    );
                    setData(sorted);
                }
            } catch {
                setError("Failed to load activity");
            }
            setLoading(false);
        };
        fetchActivity();
    }, [username]);

    if (loading)
        return (
            <p className="text-sm text-gray-500 dark:text-gray-400 mt-2">
                Loading activity...
            </p>
        );
    if (error || !data)
        return <p className="text-sm text-red-500 mt-2">{error}</p>;

    // ── Theme-aware colour palette ────────────────────────────────────────────
    //
    // SVG attributes (fill, stroke, etc.) are set as inline values, so Tailwind's
    // "dark:" variant classes cannot be used here — those only work on HTML
    // elements via class names.  Instead we read the current theme from context
    // and pick the right hex value manually.
    //
    // Colour choices:
    //   bg / border  : match Tailwind's gray-800 / gray-700 (dark) and
    //                  white / gray-200 (light) — consistent with the rest of
    //                  the profile card.
    //   grid / text  : subtle; intentionally lighter than the bar colours so
    //                  they recede behind the data.
    //   posts        : orange-500 (#f97316) — the app's primary accent colour,
    //                  used on Follow buttons and other CTAs.
    //   comments     : blue-400 (#60a5fa) — visually distinct from orange but
    //                  still harmonious; commonly associated with "replies".
    const isDark = theme === "dark";

    const colors = {
        bg:       isDark ? "#1f2937" : "#ffffff", // gray-800  / white
        border:   isDark ? "#374151" : "#e5e7eb", // gray-700  / gray-200
        grid:     isDark ? "#374151" : "#e5e7eb", // same as border — subtle gridlines
        text:     isDark ? "#9ca3af" : "#6b7280", // gray-400  / gray-500
        posts:    "#f97316",    // orange-500 — same in both themes
        comments: "#60a5fa",    // blue-400   — same in both themes
    };

    // ── Bar geometry ──────────────────────────────────────────────────────────

    const n = data.length; // number of days (typically 30)

    // The tallest possible bar must not exceed CH.  We find the maximum total
    // across all days, then clamp to at least 1 so we never divide by zero on
    // a completely empty dataset.
    const maxTotal = Math.max(...data.map((d) => d.total), 1);

    // Each day gets an equal slice of the chart width.
    const barW = CW / n;

    // Horizontal padding inside each slice so adjacent bars don't touch.
    // 18% of the slice width on each side leaves 64% for the bar itself.
    // Math.max(..., 1) ensures at least 1 logical unit of gap even for very
    // wide slices where 18% would round to 0.
    const barPad = Math.max(barW * 0.18, 1);

    // ── Y-axis grid ticks ─────────────────────────────────────────────────────
    //
    // We want 5 ticks total (0, 25%, 50%, 75%, 100% of maxTotal).
    // Math.round avoids fractional labels like "2.5".
    // Duplicate values can appear when maxTotal is small (e.g. maxTotal = 2
    // gives [0, 1, 1, 2, 2]), so we deduplicate with Set before rendering.
    const yTickCount = 4; // number of intervals → 5 tick lines including zero
    const yTicks: number[] = [];
    for (let i = 0; i <= yTickCount; i++) {
        yTicks.push(Math.round((i / yTickCount) * maxTotal));
    }
    const uniqueYTicks = [...new Set(yTicks)];

    // ── X-axis label spacing ──────────────────────────────────────────────────
    //
    // Showing a date label under every bar would overlap badly for 30 bars in
    // 644 logical units (~21 units/bar, but labels need ~40 units each).
    // Instead we show roughly 7 labels spread across the range: first bar,
    // last bar, and every labelStep-th bar in between.
    // Math.ceil(30 / 7) = 5, so labels appear at indices 0, 5, 10, 15, 20, 25, 29.
    const labelStep = Math.max(1, Math.ceil(n / 7));

    // Converts an activity count into a bar height in logical units.
    // Proportional to CH so the tallest bar exactly fills the chart area.
    const barHeight = (count: number) => (count / maxTotal) * CH;

    // ── Tooltip position calculation ──────────────────────────────────────────
    //
    // The tooltip is an HTML <div> positioned absolutely inside the container
    // div.  Its `left` is in real pixels relative to that div.
    //
    // The bar's centre in logical SVG units is:
    //   PAD.left + (barIndex + 0.5) * barW
    //
    // To convert that to real pixels we multiply by the ratio of the container's
    // rendered pixel width to the SVG's logical width (SVG_W = 700).
    // This ratio changes every time the user resizes their window, so we
    // recalculate it on every mouseover using getBoundingClientRect().
    const handleBarEnter = (day: DayActivity, barIndex: number) => {
        setHoveredDay(day);
        if (containerRef.current) {
            const rect = containerRef.current.getBoundingClientRect();
            const svgPixelRatio = rect.width / SVG_W;
            const barCentreLogical = PAD.left + (barIndex + 0.5) * barW;
            setTooltipX(barCentreLogical * svgPixelRatio);
        }
    };

    return (
        // position: relative so the absolutely-positioned tooltip is anchored
        // to this div, not to the nearest positioned ancestor further up the tree.
        <div ref={containerRef} className="mt-2 relative">

            {/* ── SVG chart ──────────────────────────────────────────────────
                viewBox defines the logical coordinate space.
                width="100%" makes the SVG stretch to its container.
                The browser scales everything inside proportionally — no JS
                needed for responsive resizing.
                display: block removes the default inline-element bottom gap. */}
            <svg
                viewBox={`0 0 ${SVG_W} ${SVG_H}`}
                width="100%"
                style={{
                    display: "block",
                    background: colors.bg,
                    border: `1px solid ${colors.border}`,
                    borderRadius: 8,
                }}
                // Clear hover state when the cursor leaves the SVG entirely,
                // so the tooltip doesn't linger after the user moves away.
                onMouseLeave={() => setHoveredDay(null)}
            >
                {/* Translate the origin to (PAD.left, PAD.top) so that all
                    child coordinates can be expressed relative to the inner
                    chart rectangle rather than the full SVG canvas. */}
                <g transform={`translate(${PAD.left},${PAD.top})`}>

                    {/* ── Horizontal grid lines + Y-axis numeric labels ──────
                        Each tick sits at a round fraction of maxTotal.
                        y = 0 is the top of the inner chart area; y = CH is the
                        x-axis baseline.  A bar of height `h` therefore starts
                        at y = CH - h, so tick y = CH - barHeight(tick). */}
                    {uniqueYTicks.map((tick) => {
                        const y = CH - barHeight(tick);
                        return (
                            <g key={tick}>
                                {/* Full-width dashed-style grid line */}
                                <line
                                    x1={0}
                                    y1={y}
                                    x2={CW}
                                    y2={y}
                                    stroke={colors.grid}
                                    strokeWidth={1}
                                />
                                {/* Numeric label to the left of the y-axis.
                                    x={-6}: 6 logical units left of the axis line
                                    (inside the PAD.left = 36 unit margin).
                                    y + 4: vertically centres the text on the line
                                    (SVG text baseline sits below the y coordinate;
                                    +4 shifts it up by roughly half the cap height
                                    of an 11-unit font). */}
                                <text
                                    x={-6}
                                    y={y + 4}
                                    textAnchor="end"
                                    fontSize={11}
                                    fill={colors.text}
                                >
                                    {tick}
                                </text>
                            </g>
                        );
                    })}

                    {/* ── X-axis baseline ────────────────────────────────────
                        A solid line at y = CH (the bottom of the chart area)
                        that bars grow upward from. */}
                    <line
                        x1={0}
                        y1={CH}
                        x2={CW}
                        y2={CH}
                        stroke={colors.grid}
                        strokeWidth={1}
                    />

                    {/* ── Bars ───────────────────────────────────────────────
                        One <g> per day.  Each group contains:
                          1. A hover-highlight background rect (only rendered
                             when this day is hovered)
                          2. The comments segment (blue, at the bottom)
                          3. The posts segment (orange, stacked on top)
                          4. An optional x-axis date label */}
                    {data.map((day, i) => {
                        // Left edge of this bar's slice, offset inward by barPad
                        const x = i * barW + barPad;
                        // Rendered bar width = slice width minus padding on both sides
                        const w = barW - 2 * barPad;

                        // Height of each segment in logical units
                        const commentH = barHeight(day.comments);
                        const postH    = barHeight(day.posts);
                        // Combined height — used to position the posts segment
                        // directly on top of the comments segment
                        const totalH   = commentH + postH;

                        // ── Stacked bar y-coordinates ──────────────────────
                        //
                        // SVG y increases downward, so "higher" on screen = smaller y.
                        // The x-axis baseline is at y = CH.
                        //
                        // Comments (blue, bottom segment):
                        //   top edge at y = CH - commentH
                        //   height   = commentH
                        //   → sits directly on the baseline
                        //
                        // Posts (orange, top segment):
                        //   top edge at y = CH - totalH
                        //   height   = postH
                        //   → its bottom edge lands at CH - totalH + postH
                        //              = CH - commentH  ← exactly where comments end

                        // Show a date label under this bar?
                        // Always show first and last; show every labelStep-th in between.
                        const showLabel =
                            i === 0 ||
                            i === n - 1 ||
                            i % labelStep === 0;

                        // Parse the "YYYY-MM-DD" date string as UTC midnight.
                        // Appending "T00:00:00Z" prevents the browser from
                        // interpreting the date as local time, which would shift
                        // it by the user's UTC offset (e.g. UTC-5 → previous day).
                        const labelDate = new Date(day.date + "T00:00:00Z");
                        const labelStr  = labelDate.toLocaleDateString(undefined, {
                            month: "short",
                            day: "numeric",
                        });

                        const isHovered = hoveredDay?.date === day.date;

                        return (
                            <g
                                key={day.date}
                                onMouseEnter={() => handleBarEnter(day, i)}
                                style={{ cursor: "pointer" }}
                            >
                                {/* Hover highlight — a full-height semi-transparent
                                    rect behind the bar so the user can see which
                                    column is active.
                                    x - 1 / w + 2: extends 1 unit beyond each side
                                    of the bar so the highlight is slightly wider,
                                    making it easier to hit with the cursor. */}
                                {isHovered && (
                                    <rect
                                        x={x - 1}
                                        y={0}
                                        width={w + 2}
                                        height={CH}
                                        fill={isDark
                                            ? "rgba(255,255,255,0.05)"  // very subtle white wash in dark mode
                                            : "rgba(0,0,0,0.04)"}       // very subtle dark wash in light mode
                                        rx={2}
                                    />
                                )}

                                {/* Comments segment — blue, grows up from baseline.
                                    Skipped entirely when comments = 0 to avoid
                                    rendering a 0-height rect (harmless but noisy). */}
                                {day.comments > 0 && (
                                    <rect
                                        x={x}
                                        y={CH - commentH}
                                        width={w}
                                        height={commentH}
                                        fill={colors.comments}
                                        rx={2}
                                        // Slightly dimmed at rest; full opacity on hover
                                        // for a subtle "focus" effect without animation
                                        opacity={isHovered ? 1 : 0.85}
                                    />
                                )}

                                {/* Posts segment — orange, stacked on top of comments.
                                    y = CH - totalH places its top edge at the combined
                                    height of both segments above the baseline. */}
                                {day.posts > 0 && (
                                    <rect
                                        x={x}
                                        y={CH - totalH}
                                        width={w}
                                        height={postH}
                                        fill={colors.posts}
                                        rx={2}
                                        opacity={isHovered ? 1 : 0.85}
                                    />
                                )}

                                {/* X-axis date label — centred under the bar.
                                    y = CH + 16: 16 logical units below the baseline
                                    (the baseline is at CH; the label's cap-height
                                    at fontSize 10 is ~7 units, so 16 gives a clear
                                    gap and keeps the text within PAD.bottom = 48). */}
                                {showLabel && (
                                    <text
                                        x={x + w / 2}
                                        y={CH + 16}
                                        textAnchor="middle"
                                        fontSize={10}
                                        fill={colors.text}
                                    >
                                        {labelStr}
                                    </text>
                                )}
                            </g>
                        );
                    })}
                </g>
            </svg>

            {/* ── Hover tooltip ───────────────────────────────────────────────
                Rendered as an HTML <div> (not SVG) so it can overflow the SVG
                boundary and benefit from Tailwind utility classes.
                `pointer-events-none` prevents the tooltip itself from
                triggering onMouseLeave on the SVG.
                `left: tooltipX` centres the tooltip on the hovered bar's pixel
                x position; `transform: translateX(-50%)` shifts it left by half
                its own width to achieve that centering.
                `top: 8` pins it 8px below the container's top edge (inside the
                PAD.top margin above the tallest bar). */}
            {hoveredDay && (
                <div
                    className="pointer-events-none absolute z-10 rounded-md bg-gray-900 dark:bg-gray-700 text-white text-xs px-3 py-2 shadow-lg whitespace-nowrap"
                    style={{
                        left: tooltipX,
                        top: 8,
                        transform: "translateX(-50%)",
                    }}
                >
                    <p className="font-semibold mb-0.5">{hoveredDay.date}</p>
                    <p>
                        <span className="inline-block w-2 h-2 rounded-sm bg-orange-400 mr-1" />
                        Posts: {hoveredDay.posts}
                    </p>
                    <p>
                        <span className="inline-block w-2 h-2 rounded-sm bg-blue-400 mr-1" />
                        Comments: {hoveredDay.comments}
                    </p>
                    {/* Divider line separates the breakdown from the total */}
                    <p className="border-t border-gray-600 mt-1 pt-1">
                        Total: {hoveredDay.total}
                    </p>
                </div>
            )}

            {/* ── Legend ──────────────────────────────────────────────────────
                Small colour swatches matching the bar segments so the chart is
                readable without hover.  Uses the same orange/blue as the bars. */}
            <div className="flex gap-5 mt-2 text-xs text-gray-500 dark:text-gray-400">
                <span className="flex items-center gap-1.5">
                    <span className="inline-block w-3 h-3 rounded-sm bg-orange-400" />
                    Posts
                </span>
                <span className="flex items-center gap-1.5">
                    <span className="inline-block w-3 h-3 rounded-sm bg-blue-400" />
                    Comments
                </span>
            </div>
        </div>
    );
}
