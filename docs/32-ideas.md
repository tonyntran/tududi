# Ideas

The Ideas page (`/ideas`, under Inbox in the sidebar) is a small board for things that are not work yet. An idea has a title and optional details. It waits in a column until it becomes a project or a task, or is deleted.

## The board

- **Columns:** New, Exploring and Parked, each with a count. New ideas land in New, and every column shows the newest idea first.
- **Wide screens** show the three columns side by side. **Phones** show one column at a time, with tabs that carry the counts.
- **Moving:** drag a card to another column with the mouse, or open **Options** on the card and choose **Move to**. Touch and keyboard users have the buttons; a touch drag would fight with scrolling. A move can be undone from the message that follows it.
- **Edit** opens the side panel. **Delete** asks first and is final.

Title and details are shown as plain text: no Markdown, no links.

## Adding an idea

Choose **Idea** in the [Add box](04-inbox-page.md#the-add-box-inbox-idea-task-note-project). The first line is the title and the other lines are the details. Nothing in the text is read as a date, `#tag`, `+Project`, `~Area` or `@person`, and an idea cannot hold files.

The Add box starts on Inbox everywhere except on the Ideas page, where it starts on Idea.

## Making it a project or a task

**Make it a project** and **Make it a task** create the item with the idea's title and details (a project's description, a task's note) and take the idea off the board. The project starts as Planned. A title over 150 characters is shortened for the project name and kept in full at the top of the description.

- **Atomic:** the new item and the change to the idea are saved together. If either fails, nothing is created and the idea stays where it was. An idea can only be converted once, so a double click never makes two.
- **Undo** removes the project or task and puts the idea back in its column, with its original date. If the project or task has been changed since, or something was added to it, Undo is refused and both stay as they are.
- **Permissions and limits:** someone who cannot create projects does not get the project button, and plan limits apply as they do to any new project.

A converted idea stays in the database, hidden, so Undo can bring back the same one.

## What ideas do not have

Tags, attachments, sharing, custom columns and public links. They are not in search, in MCP or under [Focus](25-focus.md). Ideas belong to one user and nobody else can see them. They are part of the JSON export on the [Backup & Restore](backups.md) page and are deleted with the account.

## API

| Endpoint | Meaning |
|---|---|
| `GET /api/ideas` | The ideas on the board, newest first |
| `POST /api/idea` | Create from `title` and optional `details`; it lands in New |
| `PATCH /api/idea/:uid` | Change `title`, `details` or `status` |
| `DELETE /api/idea/:uid` | Delete |
| `POST /api/idea/:uid/convert` | `{ "type": "project" }` or `{ "type": "task" }` |
| `POST /api/idea/:uid/undo-conversion` | Undo it; a 409 if the project or task has changed |

`status` is `new`, `exploring` or `parked`; anything else gets a 400. Another user's idea gets a 404.

The code is in `backend/modules/ideas/` and `frontend/components/Ideas/`.
