## My system: TalumpatiClub: Speech Club Meetings

**Developer:** Chris Lawrence Quinto (BSIT-3C)

### The problem in my own words

The TalumpatiClub currently assigns meeting roles through group chats, so the same members may keep getting the speaking opportunities while other members get fewer chances. It is also difficult to know which speech projects each member has already completed. This system will organize meetings and role assignments in one place, help officers distribute roles more fairly, and keep track of each member's speech project progress.

### Roles

| Role | What they can do |
| --- | --- |
| Club Officer | Manage meeting, role-assignment, and speech-project records; review member sign-ups and confirm assignments. |
| Member | Sign up for available meeting roles and view their own speech project progress. Members cannot view another member's private progress. |

### Resources (my database tables)

The fields below are my proposed starting structure for the database tables.

| Resource | Fields |
| --- | --- |
| Users | id, full_name, email, password_hash, role |
| Meetings | id, meeting_title, meeting_date, start_time, location, agenda, created_by, created_at, updated_at |
| Role Assignments | id, meeting_id, member_id, role_name, status, assigned_at, confirmed_by |
| Speech Projects | id, member_id, project_title, project_description, status, completed_at, notes |

### Key feature

The system will suggest members for meeting roles by prioritizing those who have not held a role recently, using their confirmed assignment history. It will also show each member's progress through the speech projects. The PHP API must calculate the suggestions and check the logged-in user's role and record ownership because frontend checks in React alone can be bypassed.

### Rules (who can do what)

- Only a logged-in Club Officer can create, update, or delete meeting records.
- Club Officers manage role assignments and confirm member sign-ups; Members can sign up only for roles that are still open.
- Members can view only their own speech project progress, not another member's records.
- The API must check the user's role and permissions on the server before allowing an action.
- Passwords must be stored as hashes, and database queries must use prepared statements.