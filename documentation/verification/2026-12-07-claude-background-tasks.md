# Probe of Claude Code background-task events

Task 39 of the Realm workspaces revision (Batch 3d, `iterate/realm-channel`).

## Setup and commands run

- **Claude Code version**: `2.1.330 (Claude Code)` (`/Users/dyrits/.local/bin/claude`)
- **Working directory**: throwaway temporary folder (`<TMPDIR>`)
- **Command**:
  ```sh
  claude -p --input-format stream-json --output-format stream-json --verbose --model haiku --permission-mode bypassPermissions
  ```
- **Prompt sent on stdin**:
  > Run the Bash command `sleep 6 && echo done` with run_in_background set to true. Do not wait for it or poll it; immediately reply 'Started' and end your turn.

## Observed event sequence (sanitized)

1. **`assistant` (`tool_use`, 2.76 s)**
   ```json
   {
     "type": "tool_use",
     "id": "toolu_018Eqk8EBCuELico8Hu3Gmuj",
     "name": "Bash",
     "input": {
       "command": "sleep 6 && echo done",
       "description": "Run sleep-and-echo command in background",
       "run_in_background": true
     }
   }
   ```
2. **`system` / `background_tasks_changed` (3.18 s, during turn 1)**
   ```json
   {
     "type": "system",
     "subtype": "background_tasks_changed",
     "tasks": [
       {
         "task_id": "bp0bbsbxj",
         "run_id": "0mxdca54z-24df9a66",
         "task_type": "local_bash",
         "description": "Run sleep-and-echo command in background"
       }
     ]
   }
   ```
3. **`system` / `task_started` (3.18 s, during turn 1)**
   ```json
   {
     "type": "system",
     "subtype": "task_started",
     "task_id": "bp0bbsbxj",
     "run_id": "0mxdca54z-24df9a66",
     "tool_use_id": "toolu_018Eqk8EBCuELico8Hu3Gmuj",
     "description": "Run sleep-and-echo command in background",
     "is_backgrounded": true,
     "task_type": "local_bash"
   }
   ```
4. **`user` (`tool_result`, 3.18 s, during turn 1)**
   Prose text mentioning the task id and a temporary output file path (`Output is being written to: <TMPDIR_CLAUDE>/tasks/bp0bbsbxj.output.`). No structured `output_file` field.
5. **`assistant` + `result` (3.91 s)** — turn 1 ends (`"Started"`).
6. **`system` / `task_updated` (9.19 s, between turns)**
   ```json
   {
     "type": "system",
     "subtype": "task_updated",
     "task_id": "bp0bbsbxj",
     "run_id": "0mxdca54z-24df9a66",
     "patch": {
       "status": "completed",
       "end_time": 1796652122108
     }
   }
   ```
7. **`system` / `task_notification` (9.19 s, between turns)**
   ```json
   {
     "type": "system",
     "subtype": "task_notification",
     "task_id": "bp0bbsbxj",
     "run_id": "0mxdca54z-24df9a66",
     "tool_use_id": "toolu_018Eqk8EBCuELico8Hu3Gmuj",
     "status": "completed",
     "output_file": "<TMPDIR_CLAUDE>/tasks/bp0bbsbxj.output",
     "summary": "Background command \"Run sleep-and-echo command in background\" completed (exit code 0)"
   }
   ```
8. **`system` / `background_tasks_changed` (9.19 s, between turns)**
   ```json
   {
     "type": "system",
     "subtype": "background_tasks_changed",
     "tasks": []
   }
   ```
9. **`system` / `init` -> `assistant` -> `result` (9.24 s–10.41 s)** — automatic wake turn runs and reports the command finished.

## Answers for tasks 40–42

- **Fields carried by background events**:
  - `background_tasks_changed.tasks[]`: `task_id`, `run_id`, `task_type`, `description`.
  - `task_started`: `task_id`, `run_id`, `tool_use_id`, `description`, `is_backgrounded`, `task_type`.
  - `task_updated`: `task_id`, `run_id`, `patch` (`status`, `end_time`).
  - `task_notification`: `task_id`, `run_id`, `tool_use_id`, `status`, `output_file`, `summary`.
- **Link to the command that started it**: **Yes.** `task_started.tool_use_id` matches the preceding `assistant` `tool_use.id`, whose `input.command` is the shell command (`"sleep 6 && echo done"`). Because `background_tasks_changed` is emitted right before `task_started` without `tool_use_id`, the adapter records `tool_use.id -> command` from `assistant` tool uses, binds `task_id -> command` on `task_started`, and attaches `command` to the emitted task list.
- **Readable output while running**: **No structured field.** Neither `background_tasks_changed` nor `task_started` carries `output` or `output_file` (the path appears as a structured field only in `task_notification` after the command completes, and earlier only in unstructured prose inside `tool_result`). Tasks 40–42 therefore leave `output: null` while a task is running and show `command` when linked (or `The harness gives no more.` when neither `command` nor `output` is present).
