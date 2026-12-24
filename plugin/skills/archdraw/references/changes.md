# Check the drawing against Git

Check even changes you made yourself.

1. Find where the branch left its target with `git merge-base <target> <head>`.
   Use that base for the whole change.
2. List all files with `git diff --no-relative --name-status <base> <head>`.
   Read each relevant diff and the surrounding code. Include templates,
   docs, scripts and tests that affect behaviour.
3. Mark each change in behaviour on the drawing. Before marking a call as
   removed, search the head for it. It may have moved.
4. Compare the drawing with the diff. Add missing behaviour and say in chat
   what you could not verify.
