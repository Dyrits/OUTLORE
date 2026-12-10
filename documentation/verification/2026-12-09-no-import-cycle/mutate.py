#!/usr/bin/env python3
"""Breaks one moved piece in place, so the tests can be shown to catch it. Run from the root of a throwaway worktree."""
import sys
name=sys.argv[1]
M={
 'guard':('packages/service/src/work/questVisibility.ts','if (yield* isChroniclerQuest(missionId)) return yield* invalid(','if (false) return yield* invalid('),
 'abandon':('packages/service/src/work/backgroundAbandonment.ts','if (registry._tag === "None" || !registry.value.has(threadId)) return;','return;'),
 'ritual':('packages/service/src/work/ritualRows.ts',': sql`r.mission_id = (SELECT mission_id FROM threads WHERE id = ${condition.runThreadId})',': sql`0 = 1 AND r.mission_id = (SELECT mission_id FROM threads WHERE id = ${condition.runThreadId})'),
}
p,a,b=M[name]; s=open(p).read(); assert s.count(a)==1,(p,a); open(p,'w').write(s.replace(a,b))
