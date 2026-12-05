import { prisma } from "../src/lib/prisma";
import { processPendingJobs } from "../src/lib/jobs";

async function main() {
  const results = await processPendingJobs(100);
  if (results.length === 0) {
    console.log("No pending jobs.");
    return;
  }
  for (const result of results) {
    console.log(`${result.status}\t${result.type}\t${result.id}\t${result.detail}`);
  }
}

main()
  .catch((error: unknown) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
