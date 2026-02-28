import {
  CloudWatchLogsClient,
  CreateLogGroupCommand,
  CreateLogStreamCommand,
  PutLogEventsCommand,
} from "@aws-sdk/client-cloudwatch-logs";

// The log group is a named container in CloudWatch that holds all logs
// for this application. Think of it like a folder.
const LOG_GROUP = "/standup-reporter";

// Create the CloudWatch client using credentials from .env.
const client = new CloudWatchLogsClient({
  region: process.env.AWS_REGION,
  credentials: {
    accessKeyId: process.env.AWS_ACCESS_KEY_ID,
    secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
  },
});

// Each run gets its own log stream, named by timestamp.
// Think of a log stream as a single file inside the log group folder —
// one per run makes it easy to find and review individual executions.
function getLogStreamName() {
  return new Date().toISOString().replace(/[:.]/g, "-");
}

// Ensure the log group exists. If it already exists, AWS throws a
// ResourceAlreadyExistsException which we silently ignore.
async function ensureLogGroup() {
  try {
    await client.send(new CreateLogGroupCommand({ logGroupName: LOG_GROUP }));
  } catch (err) {
    if (err.name !== "ResourceAlreadyExistsException") throw err;
  }
}

// Create a fresh log stream for this run.
async function createLogStream(logStreamName) {
  await client.send(
    new CreateLogStreamCommand({
      logGroupName: LOG_GROUP,
      logStreamName,
    })
  );
}

// Send a batch of log messages to CloudWatch.
// Each message is wrapped with a timestamp (required by CloudWatch).
async function putLogs(logStreamName, messages) {
  const logEvents = messages.map((message) => ({
    timestamp: Date.now(),
    message,
  }));

  await client.send(
    new PutLogEventsCommand({
      logGroupName: LOG_GROUP,
      logStreamName,
      logEvents,
    })
  );
}

// The main logger factory. Call this once at the start of a run to get
// a logger instance. All log() calls go to the same stream for that run.
async function createLogger() {
  await ensureLogGroup();
  const logStreamName = getLogStreamName();
  await createLogStream(logStreamName);

  return {
    // log() sends a message to both CloudWatch and the console so you
    // can see output locally while also having it stored in AWS.
    async log(message) {
      console.log(message);
      await putLogs(logStreamName, [message]);
    },

    // error() works the same way but prefixes the message so errors
    // are easy to search for in CloudWatch.
    async error(message) {
      console.error(message);
      await putLogs(logStreamName, [`ERROR: ${message}`]);
    },
  };
}

export { createLogger };
