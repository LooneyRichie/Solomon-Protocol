// councilVoteCache.js
// Stores council votes and archetypal scores in Redis

import { setCouncilVote, getCouncilVote } from './councilProfile.js';

// Stores council votes and archetypal scores in Redis JSON
export async function cacheVote(userId, jobId, councilVotes) {
  await setCouncilVote(userId, jobId, councilVotes);
  return true;
}

export async function retrieveVote(userId, jobId) {
  return await getCouncilVote(userId, jobId);
}
