# User-study data (Milestone 4)

Attempt First records how a participant uses the app during the A/B study. Nothing is sent to a server: the log lives
in the participant's tab (sessionStorage, so a reload continues the study) and the end screen hands it over as a JSON
file (**Download file**) or on the clipboard (**Copy data**). Both give the same JSON.

## Flow

1. **Welcome** (`/`, white study layout): what the study involves, how to complete it, what is recorded. **Start the study** starts the clock.
2. **The exercise**: exercise → set-up → work → review → reflect, as before. The exercise opens only after the welcome screen.
3. **End** (`/done`): reached with **Finish** on the reflection (`end_reason: "finished"`) or **End the study** in the ⋮ menu
   (`"ended-early"`). The data is frozen at that moment and the exercise can't be reopened. The participant code shown here
   should also be entered in the Google Form, so form answers and interaction data can be matched.

The facilitator can reset the tab for the next participant from the welcome or end screen. Set the questionnaire link in
`GOOGLE_FORM_URL` (`app/lib/study.ts`) to show a button for it.

## How it is recorded

- `app/plugins/study.client.ts` derives events by watching the session state (hints, chat, reviews, settings), the route
  and the page (tab visibility, window focus, idle, copy/paste, typing). Components need no tracking calls; anything that
  leaves no trace in the state can call `useStudy().track(type, data)`.
- Every AI call is timed in `useAi` (`ai_call`).
- `app/lib/studyReport.ts` turns the log into the exported JSON. It is pure and unit tested (`tests/studyReport.test.ts`).
- Times are wall clock. "Work start" (`work_started_at`) is when the participant confirmed the help settings; every
  "time to …" metric is measured from it. Seconds are rounded to 0.1 s.
- Idle means no input (mouse, keys, scroll, touch) for 60 s while the tab is visible. Idle time starts at the last input.

## Exported JSON

Top level: `schema`, `schema_version`, `study_code`, `variant` (`A`/`B`), `who_thought_it_shown`, `exercise`,
`opened_at`, `started_at`, `work_started_at`, `ended_at`, `exported_at`, then:

| Key | What it holds |
| --- | --- |
| `summary` | One flat object of metrics, listed below. Paste it into a spreadsheet row per participant. |
| `pages` | Per page (`welcome`, `exercise`, `setup`, `work`, `review`, `reflect`, `explain`): `visits`, `total_s`, `visible_s`, `active_s`. |
| `setup` | Initial help settings: hint budget, start (blank/guided), starter question. |
| `hints` | Each hint: when it was requested and shown, and its text. |
| `hint_budget_changes` | Each change of the number of hints: when, from, to, hints used at the time. |
| `tutor_questions` | Each question the tutor answered: kind (typed or quick action), text, when asked/answered, the reply, whether the answer was withheld. |
| `reviews` | Each review: when submitted and returned, outcome, problem step and title, the participant's explanation and confidence, the attempt that was reviewed. |
| `final_attempt`, `notes`, `explain_back`, `label_corrections`, `chat` | The final text: attempt steps, notes, explain-it-back answer, corrected "Who thought it?" labels, full tutor chat. |
| `keystrokes_by_field` | Typed characters (and deletions as `field:delete`) per input. |
| `environment` | Browser, language, time zone, viewport, screen, touch. |
| `events` | The raw log: `{ t, type, path, data }`, `t` in ms since the app was opened. Everything else is derived from it. |

## Summary metrics

**Required by the study plan**

| Metric | Definition |
| --- | --- |
| `time_to_first_hint_s` | Work start → first hint shown. Null if none. |
| `time_to_first_question_s` | Work start → first question to the tutor sent (typed or quick action) that the tutor answered. |
| `hints_used` | Hints shown. |
| `questions_asked` | Questions the tutor answered (typed + quick actions; the automatic starter question is excluded). |
| `done_by_me_pct` | The "% done by me" meter at the end. |
| `work_page_time_s` | Wall-clock time on the Work page, all visits. |
| `finished_task` | Pressed Finish on the reflection (false when ended early). |

**Outcome**: `end_reason`, `solved_per_last_review` (latest AI review found no problem), `reviews_submitted`,
`reviews_with_issue`, `reviews_repeated_issue`, `review_errors`, `time_to_first_review_s`,
`steps_revised_after_feedback`, `explanations_of_mistakes`.

**Time**: `study_duration_s` (welcome Start → end), `time_on_task_s` (work start → end, all pages), `work_page_visible_s`,
`work_page_active_s` (visible and not idle), `work_page_visits`, `setup_page_time_s`, `review_page_time_s`,
`reflect_page_time_s`, `welcome_page_time_s`.

**Attempting first**: `time_to_first_attempt_edit_s`, `time_to_first_help_request_s` (first hint request or question),
`attempt_chars_before_first_help`, `wrote_before_first_help`, `attempt_steps_filled`, `attempt_final_chars`,
`attempt_keystrokes`, `attempt_deletions`, `attempt_pastes`, `attempt_pasted_chars`, `notes_final_chars`,
`step_prompts_shown_at_end`, `step_prompts_toggles`.

**Hints**: `hint_times_since_work_start_s` (one per hint), `hint_gaps_s` (time since the previous hint),
`hint_requests`, `hint_requests_refused`, `hint_cooldown_blocks`, `gate_answers` (answers to the unlock questions),
`gate_answer_mean_chars`, `initial_hint_budget`, `final_hint_budget`, `hint_budget_increases`,
`hint_budget_decreases`, `hint_budget_max`, `hint_settings_opened`, `hint_settings_abandoned` (opened "Change hints"
and closed it without a change).

**Tutor**: `questions_typed`, `quick_check_my_step`, `quick_where_to_start`, `quick_explain_notation`,
`answer_requests` (asked for the answer outright), `answers_withheld`, `question_mean_chars`, `student_messages`,
`messages_lost_to_ai_errors`, `tutor_panel_opened`, `starter_question_shown`.

**Leaving the app** (possible use of other tools), counted from work start: `tab_hidden_count`, `tab_hidden_s`,
`window_blur_count`, `window_blur_s`, `idle_periods`, `idle_s`, `copies`, `copied_chars`, `copies_from_exercise`,
`pastes`, `pasted_chars`.

**"% done by me" over time**: `done_by_me_min_pct`, `done_by_me_max_pct`.

**Reflection**: `label_corrections` (variant A), `explained_back`, `explain_back_chars`.

**Reliability**: `ai_calls`, `ai_errors`, `ai_mean_latency_s`, `page_reloads`, `exercise_resets`, `js_errors`.

## Events

`app_opened`, `page_reload`, `page_unload`, `page_view`, `study_started`, `study_ended`, `session_created`,
`setup_confirmed`, `phase_changed`, `chat_message` (with `intent` for the participant's messages: `hint_request`,
`gate_answer`, `question`, `answer_request`, `quick_check`, `quick_start`, `quick_notation`; and the attempt length at
that moment), `chat_message_withdrawn` (taken back after an AI error), `tutor_exchange`, `hint_revealed`,
`gate_answered`, `hint_budget_changed`, `hint_settings_opened`/`closed`, `tutor_panel_opened`/`closed`,
`review_submitted`, `review_requested`, `review_result`, `review_seen`, `review_discarded`,
`review_interrupted_by_reload`, `mistake_explained`, `mistake_explanation_edited`, `revising_after_feedback`,
`attempt_edit`, `notes_edit` (lengths, at most every 5 s per field, first and last always), `share_changed`,
`step_prompts_toggled`, `label_corrected`, `explain_back_submitted`, `exercise_finished`, `ai_call`, `tab_hidden`,
`tab_visible`, `window_blur`, `window_focus`, `idle_start`, `idle_end`, `copy`, `cut`, `paste` (with up to 2,000
characters of the pasted text), `js_error`, `variant_changed_mid_study`.
