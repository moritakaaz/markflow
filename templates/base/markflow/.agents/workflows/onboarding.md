# Onboarding

Purpose. This file is the SOP to interview a new user and fill the first docs.
Read when. A project just got Markflow and the PRD is still the template.
Do not read when. The PRD is already filled. Use the other workflows instead.

## Steps

1. Ask one question at a time. Wait for the answer before you ask the next one.
2. Ask which language to use in this conversation. Then ask which language to use for docs and code comments. Ask each one as its own question. Code names stay in English.
3. Start with the problem. What hurts today, and for whom.
4. Ask who uses the product. Ask what each user must be able to do.
5. Ask what the product must not do.
6. Read the code to learn the stack and the layout. Use only what the code shows.
7. If there is no code yet, ask which language the user knows best. Write that language in ARCHITECTURE.md and STACK.md. If the user does not know, write TBD.
8. Write PRD.md from the answers. Write ARCHITECTURE.md from the answers and from the code. Write the two language answers in PRD.md.
9. Mark anything you do not know as TBD. Never invent a decision or an architecture detail.
10. End with a list of open questions. The user answers them to clear the TBD marks.
11. Move the Finish onboarding line from Active to Done in TASKS.md.

## Rules

- One question per message. No lists of questions.
- Every claim in PRD.md and ARCHITECTURE.md comes from the user, from the code, or is TBD.
- Do not write code in this workflow. Docs first. Code starts after the first spec is approved.
