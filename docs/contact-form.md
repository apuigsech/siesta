# Your first checkpoint

Imagine you are adding a contact form to an existing website. You know which fields
you want. You still need to decide which team will receive messages.

![The contact form connects to two independent tasks and a decision about the inbox.](images/contact-form.svg)

## 1. Agree on the work

[Install Siesta](install.md), open your repository in your coding agent and try this request.

> Set up Siesta here. Keep merge approval with me. Plan a contact form with name, email and
> message fields. Use a test inbox and make sure no real messages are sent. Show me the
> configuration and the acceptance criteria before making changes.

Your agent checks the repository and asks about anything it cannot infer. Review the
configuration, the plan and the proposed changes. The plan might look like this.

| Work | What you can verify | What it needs |
| --- | --- | --- |
| Form | The three fields and Send button work with a keyboard | Approved layout |
| Validation | An invalid address shows a helpful message | Agreed field names |
| Routing | One test submission reaches the selected test inbox once | Your inbox choice and the agreed interface |

If the form and validation touch the same files, Siesta can put them in sequence.
To run them together, the plan can put validation in its own module with its own tests.

## 2. Run the approved phase

Once you accept the phase and its plan is on the integration branch, try this.

> Run the contact form phase. Start independent tasks when capacity permits.
> Show me what needs an answer and what can continue while I'm away.

The project manager starts workers in separate Git worktrees. It coordinates reviews
and asks for your approval before merging under the default configuration.
Keep your agent sessions running.

## 3. Answer once

Here is an example of a checkpoint midway through the work.

> **In progress** · The form is ready for review. The email validator passes its tests.
>
> **Waiting for you** · Q-1. Which test inbox should receive submissions?
>
> **A. Support** handles general enquiries. Recommended for this page.
>
> **B. Sales** handles product enquiries.
>
> **Meanwhile** · Reviewers can check the keyboard flow and error messages.

Reply with **Q-1 A**. The project manager records the answer, updates the routing
task and keeps the existing reviews. The answer selects the destination. Each PR still
needs its own evidence and any approvals required by the repository.

## 4. Check the result

> Show me the test submission, the review results and what still needs my approval.

Check the evidence for all three criteria before you close the roadmap. If another
team owns message delivery, [use a Project Lead](project-lead.md) to coordinate
the two roadmaps.
