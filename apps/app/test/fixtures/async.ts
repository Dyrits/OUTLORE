/** Lets every promise already answered run its handlers. */
export const waitUntilSettled = () => new Promise<void>((resolve) => setTimeout(resolve, 0));
