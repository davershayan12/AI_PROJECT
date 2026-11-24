# AI detector model switcher — design

Date: 2026-11-24
Status: approved by the user in conversation ("build it")

## Intent

The plagiarism page's AI-written signal flags human academic writing as AI. The user wants the detection to be accurate, and wants to choose the detector the way claude.ai lets you switch models: a switcher on the plagiarism page itself, with several options and an honest warning on each, so the choice still makes sense after a laptop upgrade.

## Goals

- A model switcher on the plagiarism page, styled like the claude.ai model picker: a compact trigger showing the active model and a speed tag, opening a menu of options.
- Four options, each with a one-line warning: Fast check (built in), e5-small, desklib academic, desklib general.
- The chosen model is what produces the AI score for the next check, and the result card names the model that produced it.
- The choice persists in the browser.
- Slow models run as a background job with visible progress, so the page never freezes.
- A model is downloaded the first time it is used, with progress, then cached.

## Non-goals

- No second copy of the switcher in the Settings page.
- No claim that any option is proof. Every score stays an indicative signal.
- No GPU requirement and no paid service.

## Constraints

- Free and open source only. `transformers` is Apache-2.0; all three models are published open weights.
- Must run on a CPU-only laptop with 16 GB RAM. The desklib models are about 0.4B params, roughly 1.6 GB on disk and 3 GB in RAM.
- Long work runs in the background with a progress indicator.

## Approaches considered

1. **Switcher on the plagiarism page, check runs in the background.** Matches the claude.ai pattern the user asked for, and keeps a multi-minute model run from freezing the page. Chosen.
2. **Switcher plus a duplicate in Settings.** Two controls can drift apart, and the user asked for the plagiarism page specifically. Rejected.
3. **One fixed model, no choice.** The user explicitly asked for the choice, including so it survives a laptop upgrade. Rejected.

## Decided

- The switcher lives in the top bar of the plagiarism page, where the sample buttons are now.
- Options, in order: Fast check (instant), e5-small (a few seconds), desklib academic (several minutes on CPU), desklib general (several minutes on CPU).
- Default is Fast check, so a first run is never a surprise multi-minute wait.
- Each option shows its warning inside the menu. A standing line reads that the score is an indicative signal, never proof.
- The Fast check formula is corrected in the same change: the current code adds 0.35 to every score and treats ordinary academic words as an AI signature, which is the bug that flags human writing.

## Left to the builder

- Exact progress-reporting mechanism for the background job.
- Chunking and aggregation strategy for the transformer models, within the model's max length.
- Where the downloaded models are cached on disk, kept out of git.
