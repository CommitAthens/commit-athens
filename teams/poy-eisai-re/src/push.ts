export const watchPush = (_open: (meetingId: string) => void) => () => {};
export const watchToken = (_update: (status: 'active' | 'disabled' | 'unavailable') => void) => () => {};
export const syncPush = async (_ask = false): Promise<'active' | 'disabled' | 'unavailable'> => 'unavailable';
export const unregisterPush = async () => {};
