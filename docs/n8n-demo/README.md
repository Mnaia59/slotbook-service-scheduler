# n8n demo: website message → AI triage + reply draft

> **Demo project built to show my process, not client work.** The test messages are made up.

A small service business (here: the SlotBook demo tutor "Bright Minds Tutoring") gets messages from its website contact form. This n8n workflow sorts each message and writes a reply draft, so the owner only checks and sends.

![n8n workflow run](n8n_run.png)

## What it does
1. **New Website Message**: a webhook receives `name`, `email`, `business`, `message` from the contact form.
2. **Clean The Message**: trims and limits every field.
3. **AI Sorts And Drafts Reply**: an AI model (OpenRouter) returns `category` (booking / price / problem / spam / other), `urgency` (high / normal / low), a one-line `summary` and a short `reply_draft`. It is told never to invent prices, dates or promises.
4. **Check AI Answer**: if the AI answer is broken or missing, the message is marked `needs_human` instead of failing silently.
5. **Send Result Back**: returns the result as JSON (ready for a dashboard, Slack, email or a sheet).

**Drafts only:** nothing is sent to the customer automatically. A person reviews every reply.

## Real test results (14 Dec 2026)
| Test message | Category | Urgency | Time |
|---|---|---|---|
| "Can I book a 1 hour math lesson for my daughter next Tuesday after 4pm?" | booking | normal | 8.7 s |
| "I paid the £10 deposit but got no confirmation, lesson is tomorrow. Charged twice?" | problem | high | 6.5 s |
| "We can put your website on page 1 of Google in 7 days!!!" | spam (no reply) | low | 3.7 s |

Output of the "problem" test:

![AI result](n8n_result.png)

## Use it
Import `website_message_ai_triage.json` into n8n, add your own OpenRouter (or OpenAI / Claude) credential to the model node, and connect the webhook to your form. No keys are stored in this file.

Built by Mustapha Naia: I build, fix and launch web and mobile apps with AI tools (Lovable, Supabase, Next.js, Expo, Stripe, n8n).
