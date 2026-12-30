set -e

# safely kill any servers previously running on the port needed for this server
lsof -ti tcp:3000 | xargs -r kill || lsof -ti tcp:3000 | xargs -r kill -9

npm install

npm install node-fetch

npm install @huggingface/inference

# in case vulnerabilities are found after the installation
npm audit fix

npx prisma migrate reset --skip-seed

npx prisma migrate deploy

npx prisma generate

# Comment out the lines below if you don't want
# the database to be populated with example data

node scripts/createUsers.ts

node scripts/fetchTeams.ts

node scripts/fetchMatch.ts

node scripts/createPolls.ts

node scripts/createReports.ts

node scripts/createThreads.ts

node scripts/createPosts.ts

node scripts/createPollVotes.ts

node scripts/seedProfileData.ts

node scripts/seedRichData.ts

node scripts/seedReportData.ts

node scripts/seedModerationQueueData.ts

node scripts/seedFeedData.ts

# node scripts/seedActivityData.ts commented out since running this script caused a fault daily digest override

node scripts/seedUnbanAppealsData.ts