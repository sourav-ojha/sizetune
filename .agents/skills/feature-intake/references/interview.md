# The interview: settle the key decisions with the user

A build that runs unattended cannot ask questions. So the few decisions that shape the feature are made **before** approval, by the
user, one at a time. Everything else gets a default you write down.

## 1. Find the decisions

Read the request and the code first. Then list what is still open and sort it:

| Kind | Test | What you do |
|---|---|---|
| **Settled** | the user, the code, the project docs or an approved product decision already answers it | use the answer; do not ask |
| **Key decision** | a different answer gives a visibly different product, or is costly to undo (data kept, public API, who may see or do what, money, a new outside service, what is left out of the first version) **and** two or more answers are reasonable | ask the user |
| **Small choice** | anything else (labels, limits, layout details, file names, test tools) | pick the conservative default and log it as `Assumed: ... because ...` |

Most features have none to four key decisions. More than six usually means two features: propose `fi split`. None is a valid result:
write `None: <why>` and go on. Never invent a question to look thorough.

Write every key decision into the spec's `### Key decisions` table at once, with the choice `open`. Keep it one table with these five columns (write a pipe inside a cell as `\|`); anything else in that part that looks like a row is refused. The spec is then the record of
the interview: in a new session `fi check ID` names the open ones, and you continue with the first.

## 2. Ask one, wait, then ask the next

Order them so that an answer can remove later questions. One question per message:

> **1 of 3: Where should exported files go?**
> - **Download at once (my suggestion):** nothing is stored. Large reports keep the user waiting.
> - **Email a link:** works for any size. Files must be stored and deleted later.
> - **Both, by size:** best result, about twice the work.
>
> I suggest the download: your largest report today is small, and email can be added later.

- Two to four real options, each with its main cost. Put your suggestion first and give one reason that comes from this product.
- Plain words. A term from the code only when the user uses it. The question must make sense to someone who did not read the spec.
- Say what you found when it matters ("the app already sends mail through ..."), not how you found it.
- Use the host's question tool when there is one; otherwise ask in text. Either way, one question, then stop.

## 3. Record the answer and look again

Write the user's choice and name into the row, and keep the options with their trade-offs: the implementer and later readers need to know why.
Then check whether the answer settles, removes or adds another decision before you ask the next one.

| The user says | You do |
|---|---|
| "you decide", "your suggestion is fine" | record your suggestion as their choice for **this** question only |
| "go with all your suggestions" | record them for the open questions, then show the full list with the spec |
| a new option, or "is there another way?" | look at it honestly, say if it is better than yours, then ask the same question again |
| something that changes the goal | update the objective and scope first, then rebuild the list |
| nothing, or an answer to something else | the decision stays `open`; do not guess |

None of these is approval of the spec. Approval comes after the user has seen the finished spec.

## 4. Finish

Show the spec with the decisions, then the assumptions as one short list: "I chose these myself; tell me if one is wrong."
If nobody can answer (an unattended run), leave the rows `open`, stop, and report the questions with your suggestions.

## When the idea comes from research

`product-intelligence` finds and ranks ideas and the user picks one. If its opportunity is approved, its own `handoff` writes the spec
and asks open decisions in this same way. An idea the user picks up from research without that flow is a normal intake: cite the source as
context, never as a decision the user made.
