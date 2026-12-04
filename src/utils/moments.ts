import { BucketItem } from '../types';

type MomentsFields = Pick<BucketItem, 'status' | 'type' | 'hiddenInMemories'>;

// Routines never join Moments; plans show by default and tasks only when switched on
export const canBeInMoments = (item: Pick<BucketItem, 'type'>): boolean => item.type !== 'routine';

// On the Moments timeline
export const isInMoments = (item: MomentsFields): boolean =>
  item.status === 'completed' && canBeInMoments(item) && !item.hiddenInMemories;

// In Moments' collapsed Hidden section
export const isHiddenFromMoments = (item: MomentsFields): boolean =>
  item.status === 'completed' && canBeInMoments(item) && Boolean(item.hiddenInMemories);
