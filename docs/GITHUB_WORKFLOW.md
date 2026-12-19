# Daily project workflow

[Repository](https://github.com/241809-tech/ittehad-bazarease) · [History](https://github.com/241809-tech/ittehad-bazarease/commits/main) · [Checks](https://github.com/241809-tech/ittehad-bazarease/actions)

The repository uses the spelling selected during account setup. The project title follows the approved proposal.

On each working day choose an open KAN issue, pull the latest main branch and implement a real change. Run the checks below, inspect the staged diff and use the corresponding issue key with a description of the actual change.

```powershell
git pull --ff-only
cd backend
npm.cmd run lint
npm.cmd run format:check
npm.cmd test
cd ..
git status
git add -p
git diff --cached
```

Stage new files explicitly. Commit with `git commit` and enter a meaningful message. Run `git push origin main`, verify the remote commit and Actions result, then update Jira. Do not commit .env, test data, images, credentials or backups. Daily contributions must reflect actual work and cannot be made in advance.

For instructor access use repository Settings → Collaborators → Add people, verify the instructor and choose collaborator access. Check Jira project settings → Access for the member role. Invitations and acceptance are separate events.
