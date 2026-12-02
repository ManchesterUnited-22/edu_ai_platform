import { jest } from '@jest/globals';

const mockProcessDocument = jest.fn();
jest.unstable_mockModule('../../src/config/db.js', () => ({ default: {} }));
jest.unstable_mockModule('../../src/services/ingestion/pipeline.js', () => ({
  processDocument: mockProcessDocument,
}));

const { enqueueDocument, stopQueue } = await import('../../src/jobs/documentQueue.js');

test('stops accepting queued work and waits for the current document', async () => {
  let finishDocument;
  mockProcessDocument.mockImplementation(
    () => new Promise((resolve) => {
      finishDocument = resolve;
    }),
  );

  enqueueDocument('current-document');
  await new Promise((resolve) => setImmediate(resolve));
  expect(mockProcessDocument).toHaveBeenCalledWith('current-document');

  let stopped = false;
  const stopping = stopQueue(1000).then(() => {
    stopped = true;
  });
  enqueueDocument('queued-document');
  expect(stopped).toBe(false);

  finishDocument();
  await stopping;
  await new Promise((resolve) => setImmediate(resolve));

  expect(mockProcessDocument).toHaveBeenCalledTimes(1);
});
