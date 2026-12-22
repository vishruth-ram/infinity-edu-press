# Separate Exam Mocks Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans. Steps use checkbox (`- [ ]`) syntax.

**Goal:** Three mock tests (JEE Main, Advanced Paper 1 and 2) with their own shape and marking.
**Spec:** `docs/superpowers/specs/2026-12-22-separate-exam-mocks-design.md`

## Global Constraints
The table of sections and marks in the spec, verbatim.

## Review Focus
An exam with no questions must not use up the free mock; mocks taken earlier keep their scores.

### Task 1: Types, paper shapes and marking
- [ ] `worker/lib/exams.ts`: `type Exam = "main"|"adv1"|"adv2"`, `EXAMS`, `examMarks(exam: Exam|null, q, selected) => {result, marks, max}`; tests first.
- [ ] `matching` type in `shared/types.ts`, parser, migration 0002 check, grading.

### Task 2: Picking papers and scoring them
- [ ] `bank.ts`: `paperFor(db, exam): Promise<Question[]>`; `startMock(db, paper, userId, plan, exam, now, newId)`;
  `submitMock` returns `{score, maxScore, review}` and stores each result; migration `0003_mock_exam.sql`; tests first.

### Task 3: Screens and reports
- [ ] Mock screen offers the three tests; router takes `{exam}`; reports and MCP show the exam; browser check.
