# Phase 3 Mock Test Engine API

Base URL: `/api`. JSON APIs use the existing bearer JWT. Admin endpoints require the database-backed `admin` role. Attempt endpoints require the `student` role; request fields never set a score, answer key, owner, or attempt status.

## Admin test management

| Method and path | Access | Purpose |
| --- | --- | --- |
| `GET /admin/mock-tests` | Admin | List tests, including drafts and archived tests. |
| `POST /admin/mock-tests` | Admin | Create a draft test. |
| `PUT /admin/mock-tests/:id` | Admin | Edit configuration. Server-managed publication and archive fields are ignored. |
| `POST /admin/mock-tests/:id/publish` | Admin | Publish a configured test. |
| `POST /admin/mock-tests/:id/archive` | Admin | Unpublish and archive a test. |
| `DELETE /admin/mock-tests/:id` | Admin | Delete only when no attempts exist; otherwise archive it. |

Create JSON fields include `title`, `description`, `category`, `difficulty` (`easy`, `medium`, `hard`, `mixed`), `durationMinutes` (5–240), `totalQuestions`, `totalMarks`, `negativeMarkingEnabled`, `questions` (optional fixed list of published question IDs), `selectionCriteria`, `companyTags`, and `isFeatured`. Creation always starts as a draft even if `isPublished` is supplied. A test needs a category/selection category or fixed question list. A fixed list must contain exactly `totalQuestions` published questions.

`selectionCriteria` supports `categories` (IDs), `topics` (IDs), `difficulties` (`easy`, `medium`, `hard`), `shuffleQuestions` (default true), and `shuffleOptions` (default false). If no fixed question list is supplied, a start selects published questions matching criteria. The test's `category` and non-mixed `difficulty` are fallbacks. Publishing validates that selection rules exist; at start, too few eligible questions returns `409`.

## Student attempt flow

| Method and path | Access | Purpose |
| --- | --- | --- |
| `POST /student/mock-tests/:id/start` | Student | Start or resume the student's active attempt for a published test. |
| `PUT /student/attempts/:id/answers` | Student, owner | Save one answer and optional time/review state. |
| `POST /student/attempts/:id/submit` | Student, owner | Submit manually, or as timed out if the server deadline has passed. |
| `GET /student/attempts/:id` | Student, owner | Get the active attempt or submitted result/review. |
| `GET /student/attempts` | Student | List the authenticated student's history (optional `limit`, max 100). |

Starting creates a question snapshot, including the test's negative-marking setting, and returns `{ success, data }`. Each answer has `question`, `questionText`, `questionType`, option `{label,text}` pairs, `selectedAnswer`, `timeSpentSeconds`, and `markedForReview`. It never includes `correctAnswer`, `explanation`, correctness, or marks awarded while `in_progress`.

Save body: `{ "questionId": "...", "selectedAnswer": "A" }`; for `mcq_multiple`, send an array such as `["A","C"]`. `selectedAnswer: null` clears an answer. `timeSpentSeconds` and `markedForReview` are optional. The question must belong to this attempt and option labels must be valid. Client score fields are ignored.

Deadline is `startedAt + durationMinutes`. Saving after that deadline triggers automatic submission and returns `409`; submitting after the deadline records `timed_out`. The timer is enforced on every answer save and submission. Repeated start returns the current active attempt. A partial unique index prevents concurrent active attempts. Submission uses a conditional `in_progress` update, so only one concurrent submission can succeed; later submissions return `409`.

After submission, responses include score, configured maximum marks, percentage, accuracy (correct / attempted), counts, and question-wise correct answers and explanations. Correctness requires an exact set match for multiple choice. Incorrect answers lose their question's `negativeMarks` only when the attempt's snapshotted `negativeMarkingEnabled` is true. Legacy attempts without this snapshot retain the prior behavior and use the test's current setting. Unanswered questions earn zero. The result is calculated atomically on the server with the status transition, so answer writes and submissions serialize on the attempt document.

## Access and errors

401 means missing/invalid authentication, 403 means wrong role, 404 means missing test/attempt or an attempt not owned by the caller, 400 means invalid input, and 409 means expired, insufficient eligible questions, immutable submitted attempt, or duplicate submission. Responses use the existing `{ success: false, message }` error envelope.

Attempt history and detail are always scoped by `req.user._id`. Test publication and role checks use existing middleware. Existing public `GET /mock-tests` remains unchanged and does not disclose fixed question IDs.

Published legacy mock tests without an `isArchived` field are treated as not archived in both the public catalog and the start endpoint. Explicitly archived tests remain unavailable to students.

## Operational notes

MongoDB 4.2 or newer is required. Phase 3 uses an aggregation update pipeline with `findOneAndUpdate` to atomically write an answer or calculate and finalize a submission.

The `TestAttempt` schema declares a partial unique index on `{ student: 1, mockTest: 1 }`, with `unique: true` and `partialFilterExpression: { status: 'in_progress' }`. The deployment database must have this schema index created: it permits only one in-progress attempt per student and mock test, while allowing multiple submitted or timed-out attempts for the same pair. Do not infer or hard-code an index name; use the schema declaration as the source of truth.

Before creating the index, check the collection used by the `TestAttempt` model for duplicate active pairs. This read-only aggregation reports the student, mock test, attempt IDs, and count for each duplicate; substitute the model's actual collection name for the placeholder:

```javascript
db.getCollection('<TestAttempt collection>').aggregate([
  { $match: { status: 'in_progress' } },
  {
    $group: {
      _id: { student: '$student', mockTest: '$mockTest' },
      attemptIds: { $push: '$_id' },
      count: { $sum: 1 },
    },
  },
  { $match: { count: { $gt: 1 } } },
]);
```

Resolve any reported duplicates using the deployment's approved data-retention procedure before creating the index; do not delete or change attempts automatically. Expired attempts finalize when a student next saves or submits; there is no background expiry worker. There is no resume policy beyond returning the active attempt, no per-question partial credit, and selection randomness is application-level rather than cryptographically seeded. Test configuration edits do not alter question snapshots already stored in attempts.
