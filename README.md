# Tourist Guide

An AI travel companion for Istanbul and Izmir. Four agents plan a trip that keeps the budget, and plain code checks every result. Final project by Mehmet Velat Soydan.

![The agents plan a trip](docs/agents.png)

| Trip, offline | Locals |
|---|---|
| ![Trip](docs/trip.png) | ![Locals](docs/locals.png) |
| **Landmark scanner** | **Prompt inspector** |
| ![Scanner](docs/scanner.png) | ![Inspector](docs/inspector.png) |

## Run it

Needs Node.js 22.13 or newer (LTS).

```
npm install
npm run dev
```

Open http://localhost:5173. For the finished version with real offline support, run `npm run build` and `npm start`, then open http://localhost:4000.

| Command | Purpose |
|---|---|
| `npm test` | 29 automatic tests |
| `npm run evaluate` | 1,000 random trips and the note test |
| `npm run typecheck` | Type check of both parts |

## How the agents work

```
Request
  -> Constraint Analyzer   note to strict limits
  -> Itinerary Planner     tools: search_places, check_plan
  -> code check
  -> Budget Optimizer      only when the plan is too expensive
  -> code: shorter route
  -> Final Reviewer        approve, or back to the planner (max. 2 times)
  -> final safety check    removes what still breaks a rule
```

- Each agent has its own prompt: role, task, rules, optional examples, output schema.
- Answers must be JSON that matches a schema. A wrong answer goes back once with the list of errors.
- Place ids are checked against the data, so an invented place is rejected.
- Costs, hours and travel times are calculated by code, never by the model.
- If the AI service fails, rules finish the plan and the page says so.

## Live AI

Copy `.env.example` to `.env` and add a key for Google Gemini, Anthropic Claude or another service with the OpenAI format. Without a key the app runs in **demo mode**: the same workflow, but rules answer in place of the model. The page always shows which mode is active.

## Results

`npm run evaluate`, demo mode without AI:

| Test | Result |
|---|---|
| Valid plans, random suitable places without checks | 58.2% |
| Valid plans, full workflow | 100% of 1,000 trips |
| Test notes understood by keyword rules | 4 of 6 |

The results for zero-shot and few-shot prompts depend on the model. Measure them in the Prompt lab with your own key.

## Structure

```
client/src     pages, components, drawings, offline storage
server/src     agents, prompts, tools, llm, data, routes
shared         types used by both
```

## Limits

- Prices, opening hours and closed days are sample values. Travel times are estimates from distance.
- The people in Locals are invented. Requests stay on the device.
- The scanner simulates AR. Points do not follow a real building in the camera picture.
- There are no user accounts, payments or bookings.
