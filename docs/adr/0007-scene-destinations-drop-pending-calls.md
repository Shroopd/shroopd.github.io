---
status: accepted
---

# A jump or match to a scene drops every pending call

A **procedure** is a label reached by `call name`, and `return` goes back to just after the latest pending call. While a call is pending, a jump or match to another procedure label keeps it, so a procedure can branch with prompts into labels of its own that each end in `return`. A jump or match to a scene drops the whole stack of pending calls. A jump or prompt can target a procedure label only from code that always has a call pending, and calls never form a cycle. Both are load errors otherwise.

We chose this so that a reusable procedure can still offer choices, while the stack can never grow without bound and the flow checks can follow every route.

## Considered options

- **A real call stack, kept until a `return`.** This is what most languages do, and what a reader is likely to expect. But a prompt loop that never reaches a `return` (for example a scene whose prompt goes back to itself, matched again and again from inside a procedure) would make the stack grow forever. The flow checks would also have to track a stack of any depth.
- **Procedures that can't be left.** Jumps and prompts inside a procedure could only target labels in the same procedure. This is safe, but it rules out a procedure whose prompt leaves for a scene, which is a natural way to end an interlude.

## Consequences

- Leaving a procedure for a scene is a one-way exit. A later `return` there has nothing to go back to. That is a load error, because the flow checks follow every route and a `return` must always have a call pending.
- With no recursion, the stack is bounded by the deepest chain of nested calls. So the flow and neighbor checks look at each procedure once for every route that calls it, which in effect inlines it. This is exact (the caller's open prompts and pace are known inside the procedure), at a cost of about call sites times procedure size, multiplied again by nesting. A widely reused procedure that calls other widely reused procedures is the case that grows.
- A fresh start (Restart or a go-to) begins with no pending calls, so a procedure is never a place to start.
