export type ReviewType = 'general' | 'security' | 'performance' | 'bugs';

export const DEMO_DATA: Record<ReviewType, { sampleCode: string; language: string; sampleReview: string }> = {
  general: {
    language: 'typescript',
    sampleCode: `// User processing function
function processUsers(users: any[]) {
  let result = []
  for (var i = 0; i < users.length; i++) {
    if (users[i].active == true) {
      result.push(users[i].name)
    }
  }
  return result
}`,
    sampleReview: `## Code Review Summary

**Overall**: The logic is functional but the code has several type safety, style, and readability issues that should be addressed before production use.

---

### 1. Type Safety — \`any[]\` Parameter

**Line 1**: The \`users: any[]\` parameter bypasses TypeScript entirely. This means the compiler cannot catch typos like \`users[i].nme\` or \`users[i].activ\`, and your editor loses autocomplete.

**Fix**: Define an interface:

\`\`\`typescript
interface User {
  name: string;
  active: boolean;
  // add other fields as needed
}

function processUsers(users: User[]): string[] {
\`\`\`

---

### 2. Missing Return Type Annotation

The function has no explicit return type. While TypeScript can infer it from the \`any[]\` context, adding \`: string[]\` makes the contract explicit and prevents callers from misusing the output.

---

### 3. \`var\` Declaration in Loop

**Line 3**: \`var i\` has function scope, not block scope. In async or nested contexts this is a common source of bugs. Use \`let\` or, better yet, eliminate the loop entirely (see below).

---

### 4. Loose Equality Check

**Line 4**: \`users[i].active == true\` uses loose equality (\`==\`), which allows coercion. A value of \`1\` or \`"true"\` would pass. With a proper \`boolean\` type this is doubly redundant — just write \`if (users[i].active)\`.

---

### 5. Imperative Loop vs. Functional Style

The entire function is a filter-then-map operation. The \`for\` loop is harder to read and easier to get wrong than the declarative equivalent:

\`\`\`typescript
function processUsers(users: User[]): string[] {
  return users
    .filter(user => user.active)
    .map(user => user.name);
}
\`\`\`

This is shorter, eliminates the mutable \`result\` variable, and has no loop-index bugs. The \`filter + map\` pattern also composes naturally with other array methods.

---

### 6. Uninitialized Array Type

**Line 2**: \`let result = []\` is inferred as \`never[]\` in strict mode because there is no type annotation and no initial elements. This can cause confusing type errors downstream. If you keep the imperative style, annotate it:

\`\`\`typescript
const result: string[] = [];
\`\`\`

---

### Summary of Changes

| Issue | Severity | Fix |
|-------|----------|-----|
| \`any[]\` parameter | High | Define \`User\` interface |
| Missing return type | Medium | Add \`: string[]\` |
| \`var\` in loop | Medium | Use \`let\` or rewrite |
| Loose equality | Low | Use \`===\` or drop \`=== true\` |
| Imperative loop | Low | Use \`filter().map()\` |
| Untyped result array | Low | Annotate \`result: string[]\` |

The rewritten one-liner is both the most idiomatic and the most correct solution here.`,
  },

  security: {
    language: 'javascript',
    sampleCode: `// Express route handler
app.get('/user/:id', (req, res) => {
  const query = \`SELECT * FROM users WHERE id = \${req.params.id}\`
  db.query(query).then(user => res.json(user))
})`,
    sampleReview: `## Security Review

**Risk Level: CRITICAL** — This route has multiple exploitable vulnerabilities. Do not deploy this code.

---

### CRITICAL: SQL Injection (CWE-89)

**Line 2**: String interpolation directly into a SQL query is a textbook SQL injection vulnerability. An attacker sending:

\`\`\`
GET /user/1 OR 1=1--
\`\`\`

would return all rows in the \`users\` table. With stacked queries enabled, they could \`DROP TABLE users\` or exfiltrate the entire database.

**Fix**: Use parameterized queries:

\`\`\`javascript
const query = 'SELECT id, name, email FROM users WHERE id = $1';
db.query(query, [req.params.id]).then(user => res.json(user));
\`\`\`

The database driver handles escaping. Never concatenate user input into query strings.

---

### HIGH: No Input Validation

\`req.params.id\` is used without any validation. There is no check that it is:
- A valid integer (not a float, string, or object)
- Within a reasonable range
- Not excessively long (potential for buffer issues in some drivers)

**Fix**:

\`\`\`javascript
const id = parseInt(req.params.id, 10);
if (isNaN(id) || id <= 0) {
  return res.status(400).json({ error: 'Invalid user ID' });
}
\`\`\`

---

### HIGH: No Authentication or Authorization

Any unauthenticated caller can read any user record by iterating IDs (\`/user/1\`, \`/user/2\`, ...). This is an Insecure Direct Object Reference (IDOR) — OWASP A01:2021.

**Fix**: Add auth middleware and verify the caller owns or has permission to access the requested user ID:

\`\`\`javascript
app.get('/user/:id', requireAuth, async (req, res) => {
  if (req.user.id !== parseInt(req.params.id, 10) && !req.user.isAdmin) {
    return res.status(403).json({ error: 'Forbidden' });
  }
  // ...
});
\`\`\`

---

### MEDIUM: \`SELECT *\` Data Exposure

**Line 2**: Selecting all columns means any new column added to the table — password hash, 2FA secret, PII — is immediately exposed through this endpoint. Always select only the columns you need:

\`\`\`sql
SELECT id, name, email, created_at FROM users WHERE id = $1
\`\`\`

---

### LOW: No Error Handling

The \`.then()\` chain has no \`.catch()\`. A database error causes an unhandled promise rejection, which:
- Leaks a stack trace to the client in development mode
- Crashes the Node process in older versions
- Returns no response, hanging the client connection

**Fix**:

\`\`\`javascript
db.query(query, [id])
  .then(result => res.json(result.rows[0] ?? null))
  .catch(err => {
    console.error('DB error:', err);
    res.status(500).json({ error: 'Internal server error' });
  });
\`\`\`

---

### Summary

| Vulnerability | Severity | OWASP | Fix |
|--------------|----------|-------|-----|
| SQL Injection | Critical | A03:2021 | Parameterized queries |
| Missing input validation | High | A03:2021 | Parse + validate ID |
| No authentication | High | A01:2021 | Auth middleware |
| IDOR | High | A01:2021 | Authorization check |
| SELECT * exposure | Medium | A02:2021 | Explicit column list |
| No error handling | Low | A09:2021 | .catch() handler |`,
  },

  performance: {
    language: 'typescript',
    sampleCode: `// Find duplicate numbers in array
function findDuplicates(arr: number[]): number[] {
  const duplicates: number[] = []
  for (let i = 0; i < arr.length; i++) {
    for (let j = i + 1; j < arr.length; j++) {
      if (arr[i] === arr[j] && !duplicates.includes(arr[i])) {
        duplicates.push(arr[i])
      }
    }
  }
  return duplicates
}`,
    sampleReview: `## Performance Review

**Verdict**: The implementation is O(n³) in the worst case. For an array of 10,000 numbers, this is roughly **10¹² operations**. The same result can be achieved in O(n) with a single pass.

---

### Primary Issue: O(n³) Time Complexity

The nested loops are O(n²) by themselves. On every inner iteration, \`duplicates.includes(arr[i])\` performs a **linear scan** of the \`duplicates\` array, making the total complexity O(n² × d) where d is the number of duplicates found so far. In the worst case (all values are duplicates), this degrades to O(n³).

\`\`\`
n = 10       → ~1,000 ops       (imperceptible)
n = 1,000    → ~1,000,000 ops   (fast)
n = 10,000   → ~10^9 ops        (seconds)
n = 100,000  → ~10^12 ops       (minutes)
\`\`\`

---

### O(n) Solution Using Sets

The canonical solution uses two Sets — one to track seen values, one to collect duplicates:

\`\`\`typescript
function findDuplicates(arr: number[]): number[] {
  const seen = new Set<number>();
  const duplicates = new Set<number>();
  for (const num of arr) {
    if (seen.has(num)) {
      duplicates.add(num);
    } else {
      seen.add(num);
    }
  }
  return Array.from(duplicates);
}
\`\`\`

- **One pass** over the array — O(n)
- \`Set.has()\` is O(1) average (hash table lookup)
- \`Set.add()\` deduplication replaces the \`includes()\` scan
- Memory: O(n) for the two Sets — acceptable trade-off

---

### Why \`Array.includes()\` is the Hidden Killer

\`Array.prototype.includes()\` iterates from index 0 each time. Inside an O(n²) loop, this creates a multiplicative cost that most developers underestimate. The \`Set\` equivalent, \`Set.prototype.has()\`, uses a hash map under the hood and is O(1) regardless of set size.

---

### Alternative: Sort-Based O(n log n)

If you prefer no extra memory allocation, a sort-first approach achieves O(n log n):

\`\`\`typescript
function findDuplicates(arr: number[]): number[] {
  const sorted = [...arr].sort((a, b) => a - b);
  const duplicates: number[] = [];
  for (let i = 1; i < sorted.length; i++) {
    if (sorted[i] === sorted[i - 1] && sorted[i] !== sorted[i - 2]) {
      duplicates.push(sorted[i]);
    }
  }
  return duplicates;
}
\`\`\`

This uses O(n) memory for the spread copy (unavoidable without mutating the input), but only one pass after sorting.

---

### Recommendation

Use the **Set-based O(n)** solution. It is the clearest, fastest, and idiomatic TypeScript. The sort-based approach is a reasonable alternative if you need sorted output as a side effect.

| Approach | Time | Space | Notes |
|----------|------|-------|-------|
| Current (nested loops) | O(n³) | O(d) | Unacceptable at scale |
| Set-based | O(n) | O(n) | Recommended |
| Sort-based | O(n log n) | O(n) | Good if sorted output needed |`,
  },

  bugs: {
    language: 'typescript',
    sampleCode: `// Fetch with timeout
async function fetchData(url: string) {
  const controller = new AbortController()
  setTimeout(() => controller.abort(), 5000)
  const res = await fetch(url, { signal: controller.signal })
  const data = res.json()
  return data
}`,
    sampleReview: `## Bug Detection

**Bugs found: 4** — Two will cause incorrect runtime behavior, two are resource leaks.

---

### Bug 1 (Critical): Missing \`await\` on \`res.json()\`

**Line 6**: \`res.json()\` returns a \`Promise<unknown>\`, not the parsed data. Without \`await\`, the function returns a \`Promise\` object rather than the actual JSON body.

\`\`\`typescript
// Buggy — returns Promise<unknown>, not the data
const data = res.json();

// Fixed
const data = await res.json();
\`\`\`

Callers doing \`const result = await fetchData(url)\` would receive a resolved \`Promise\` object, not the parsed response. This bug is silent — no error is thrown, just wrong data.

---

### Bug 2 (High): Timer Not Cleared on Success

**Line 3**: The \`setTimeout\` is never cancelled. If \`fetch()\` completes in under 5 seconds, the timer still fires at 5s and calls \`controller.abort()\`. At that point:
- If the controller is still referenced somewhere, it aborts a completed request (harmless but wasteful)
- In tight retry loops, this can abort the *next* request that reuses the same controller pattern

**Fix**: Capture the timer ID and clear it after the fetch resolves:

\`\`\`typescript
const timerId = setTimeout(() => controller.abort(), 5000);
const res = await fetch(url, { signal: controller.signal });
clearTimeout(timerId);
\`\`\`

---

### Bug 3 (Medium): No \`response.ok\` Check

**Line 5**: HTTP error responses (4xx, 5xx) do not throw — \`fetch()\` only rejects on network failure. A 404 or 500 response silently reaches \`res.json()\`, which may parse an error body like \`{ "error": "not found" }\` as if it were valid data.

**Fix**:

\`\`\`typescript
if (!res.ok) {
  throw new Error(\`HTTP \${res.status}: \${res.statusText}\`);
}
\`\`\`

---

### Bug 4 (Low): \`AbortError\` Not Distinguished

When the timeout fires, \`fetch()\` throws a \`DOMException\` with \`name === 'AbortError'\`. Any caller wrapping this function in a generic \`catch\` will silently swallow the timeout, making it impossible to distinguish "server returned 500" from "request timed out".

**Fix**: Let callers handle it, or explicitly re-throw with context:

\`\`\`typescript
} catch (err) {
  if ((err as Error).name === 'AbortError') {
    throw new Error(\`Request timed out after 5000ms: \${url}\`);
  }
  throw err;
}
\`\`\`

---

### Fixed Implementation

\`\`\`typescript
async function fetchData(url: string): Promise<unknown> {
  const controller = new AbortController();
  const timerId = setTimeout(() => controller.abort(), 5000);
  try {
    const res = await fetch(url, { signal: controller.signal });
    clearTimeout(timerId);
    if (!res.ok) {
      throw new Error(\`HTTP \${res.status}: \${res.statusText}\`);
    }
    return await res.json();
  } catch (err) {
    clearTimeout(timerId);
    if ((err as Error).name === 'AbortError') {
      throw new Error(\`Request timed out after 5000ms: \${url}\`);
    }
    throw err;
  }
}
\`\`\`

---

### Bug Summary

| Bug | Severity | Impact |
|-----|----------|--------|
| Missing \`await\` on \`res.json()\` | Critical | Returns Promise instead of data |
| Timer not cleared on success | High | Stale abort fires after completion |
| No \`response.ok\` check | Medium | HTTP errors silently parsed as data |
| AbortError not distinguished | Low | Timeout indistinguishable from other errors |`,
  },
};
