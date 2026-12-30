export function paginateArray<T>(
    arr: T[],
    pageSize: number,
    pageNumber: number
    ): T[] {
    const newArray: T[] = [];
    let newI = 0;

    for (let i = pageSize * pageNumber - pageSize; i < pageSize * pageNumber; i++) {
        if (arr[i] === undefined) {
        return newArray;
        } else {
        newArray[newI] = arr[i];
        newI++;
        }
    }

    return newArray;
}