# Sharding experiment

A local simulation to learn how JobTrail behaves on a sharded cluster. It is not part of normal running, and it is not a performance test: both shards share one machine.

## Run it

1. Download MongoDB Community Server (zip) and put `mongod` and `mongos` in `~/shardlab/bin`, or set `MONGO_BIN`.
2. In `server/`: `npm run shard:lab`

[`server/scripts/shard-lab.mjs`](../server/scripts/shard-lab.mjs) starts a config server, two shards and `mongos` (each a single node), seeds 20,000 jobs and 4,000 applications for 200 sample users, runs the API against it, prints the results and stops everything. It does not read `server/.env`. Data and logs stay in `~/shardlab/run`.

## Shard keys

| Collection | Shard key | Reason |
|---|---|---|
| `applications` | `{ userId: 1 }` | A user's queries go to one shard; the unique `{userId, jobId}` index starts with the key |
| `searchmatches` | `{ savedSearchId: 1 }` | Matches are read per saved search; its unique index starts with the key |
| `jobs` | `{ dedupeKey: 1 }` | Ingest upserts filter on it; it is a hash, so it spreads evenly |
| users, refreshtokens, savedsearches | not sharded | Small |

Chunks are split and moved by hand, with the balancer off. This amount of data would not move by itself.

## The one change the app needed

A sharded collection can only enforce a unique index that starts with the shard key. MongoDB refused to shard `jobs` while `{sources.source, sources.externalId}` was unique. With `MONGO_SHARDED=true` that index is created non-unique.

**Cost:** if a source changes a job's title, company or location, the same listing is stored a second time. The lab reproduces this.

## Results (MongoDB 8.0.38, Windows, 2026-12-06)

| Check | Result |
|---|---|
| Data on both shards | applications 2000 / 2000, jobs 10011 / 9989 |
| 10 simultaneous saves of one job | one application |
| Save, status change, note, summary, delete, saved search | work through `mongos` |
| Same job from two sources | stored once |
| One user's applications; job by `dedupeKey` | one shard (`SINGLE_SHARD`) |
| Keyword search; job by `_id` | both shards (`SHARD_MERGE_SORT`, `SHARD_MERGE`) |
| Shard 2 stopped | user on shard 1 reads applications; user on shard 2 gets 500; creating a saved search (searches all jobs) gets 500 |
| Shard 2 restarted | recovers |

## What this shows, and what it does not

- `userId` is an ObjectId, which increases over time. With a ranged key every new user lands on the last shard. A real deployment would need to deal with that; a hashed key spreads users but cannot back the unique index.
- Opening one job (`_id`) and keyword search ask every shard, so more shards would not make them cheaper.
- Each shard is a single node, so losing one loses access to its data. Replica sets of three would be the next step.
- Not tested: speed, large data, the balancer, the worker, reminders, or changing a shard key.
