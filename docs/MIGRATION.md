# Migration

This file explains what update does when a project moves to a newer version. Read it before you run update on an old project.

Update restores missing files. It updates files you did not change. It never overwrites a file you changed. ARCHITECTURE.md, STACK.md, and MCP.md are user owned. Update only restores them when they are missing. Run doctor after update and read the warnings.

## 0.6.0

- Update adds the new spec sections, the per app docs, and the testing guide. ARCHITECTURE.md and STACK.md stay user owned.
- Doctor now errors on a corrupt marker and warns when docs drift from discovery.
- Check by hand. Add Implementation and Tests to specs you wrote by hand.

## 0.5.0

- Update adds the resume workflow and the Done status to the template.
- Doctor now warns when the index status differs from the spec status.
- Check by hand. Add the resume trigger to AGENTS.md when you edited it by hand.

## 0.4.5

- Update changes nothing in your docs when you did not change them.
- Doctor now warns when a language line or the whole Language section is gone.
- Check by hand. Restore the Language section in PRD.md when you deleted it.

## 0.4.4

- Update fixes the file name rule in template AGENTS.md.
- Doctor now warns on an empty language value.
- Check by hand. Fill any language line you left blank.

## 0.4.3

- Update restores the new house rules in template AGENTS.md when you did not edit it.
- Doctor now warns on unknown status values.
- Check by hand. Answer the language lines in PRD.md when you edited it by hand.

## 0.4.2

- Update keeps ARCHITECTURE.md, STACK.md, and MCP.md when you filled them.
- Doctor now matches specs by exact file name.
- Check by hand. Run doctor and read the new warnings.

## 0.4.1

- Update bumps the marker to the new template.
- The onboarding order changed, so a workflow you edited by hand keeps the old order.
- Check by hand. Read onboarding.md and move the language questions first when you want the new order.

## 0.4.0

- Update restores missing template files and updates files you did not change.
- The template now asks two language questions in onboarding.
- Check by hand. Answer both language lines in PRD.md.
