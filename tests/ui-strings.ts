// Exact error copy observed in the Expense Manager app (build 060dd245).
// Update here when the app's copy changes; tests import from this file
// so no test hard-codes UI text.
//
// Where each message appears:
//  - wrongPasswordError, duplicateEmailError: inline text on the form screen.
//  - the other three: a native alert titled "Validation" with an "OK"
//    button. The alert reports only the first failing field, so
//    emptyFieldsError is the email message.
export const UI = {
  expense: {
    // Native "Success" alert after saving a new expense.
    createdAlert: 'Expense created',
    // Native "Success" alert after saving changes to an existing expense.
    updatedAlert: 'Expense updated',
    // What the label button shows when no label is chosen.
    noLabel: 'Select label...',
    // Inline errors shown beside the field, near the top of the form.
    titleRequired: 'Title is required',
    amountPositive: 'Amount must be > 0',
    // Letters in Amount get past the form and are rejected by the server, which
    // raises a native alert instead of an inline error (cf. issue #169).
    rejectedAlert: 'Validation failed. Please check your input.',
  },
  group: {
    // Native "Success" alert after tapping Add on the Add Members step; the
    // Close path says only "Group created!".
    invitedAlert: 'Group created! Members invited.',
    // Inline text on the Create Group form when the name is empty.
    nameRequiredError: 'Group name is required',
    // The description counter reads "<n>/500".
    descriptionLimit: 500,
  },
  login: {
    wrongPasswordError: 'Invalid email or password',
    // Native "Validation" alert; reports only the first failing field.
    emptyFieldsError: 'Email is required',
    missingPasswordError: 'Password is required',
  },
  signup: {
    // Inline text on the form (no alert), shown once the name is the first
    // failing field (password rules are checked before it).
    invalidNameError: 'Name can only contain letters, spaces, hyphens, and apostrophes',
    duplicateEmailError: 'Unable to create account. Please try another email.',
    emptyFieldsError: 'Email is required',
    invalidEmailError: 'Please enter a valid email',
    shortPasswordError: 'Password must be at least 8 characters',
    // Inline text when the request never got an answer (seen on the first
    // signup of a cold CI run, even though the emulator's network was up).
    networkError: 'Network error. Check your connection.',
  },
} as const;
