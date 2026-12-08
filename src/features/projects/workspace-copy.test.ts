import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

import arWorkspace from '../../../messages/ar/workspace.json';
import enWorkspace from '../../../messages/en/workspace.json';
import { hardcodedCopy } from '../../../tests/helpers/hardcoded-copy';
import { EN_STAGE_MESSAGES, WORKFLOW_STAGES } from './lib/stages';

/**
 * AR-031 — the workspace surface (shell, tabs, assets, members, activity,
 * export, preview, workflow and the mounted media panel).
 *
 * The proofs every extraction makes:
 *
 *   1. the SURFACE reads its copy from the catalog — the shared scanner fails
 *      on English still written in a `.tsx` source;
 *   2. the `.ts` seams carry no stray English literals (the scanner only sees
 *      `.tsx` text nodes and copy attributes);
 *   3. the ENGLISH is verbatim what the components rendered before AR-031;
 *   4. the ARABIC is really Arabic — nothing empty, nothing a copy of English;
 *   5. every placeholder survives, and no value uses a bare `#` (which would
 *      flip the Latin digits the locale deliberately keeps).
 */
const SURFACE = [
    'src/features/projects/components/workspace/workspace-header.tsx',
    'src/features/projects/components/workspace/workspace-tabs.tsx',
    'src/features/projects/components/workspace/assets-tab.tsx',
    'src/features/projects/components/workspace/members-tab.tsx',
    'src/features/projects/components/workspace/activity-tab.tsx',
    'src/features/projects/components/workspace/project-export.tsx',
    'src/features/projects/components/workspace/preview-panel.tsx',
    'src/features/projects/components/workspace/workflow-stepper.tsx',
    'src/features/projects/components/workspace/workspace-not-found.tsx',
    'src/features/projects/components/workspace/workspace-skeleton.tsx',
    'src/features/projects/components/workspace/project-workspace.tsx',
    'src/features/projects/components/workspace/content-tab.tsx',
    'src/features/projects/components/workspace/audio-tab.tsx',
    'src/features/projects/components/workspace/media-tab.tsx',
    'src/features/media/components/media-workspace/media-workspace.tsx',
    'src/features/billing/components/generation-indicator.tsx',
];

/** `.ts` seams whose English lives in the catalog or the pinned floor bag. */
const TS_SEAMS = [
    'src/features/projects/lib/workspace-labels.ts',
    'src/features/projects/hooks/use-collaboration.ts',
    'src/features/projects/hooks/use-workflow-stages.ts',
];

const FLOOR = {
        "activity": {
            "asRole": " as {role}",
            "emptyDescription": "Invites, member changes and generations will appear here as your team works.",
            "emptyTitle": "No activity yet",
            "errorFallback": "Try again in a moment.",
            "errorTitle": "Could not load activity",
            "filterAria": "Filter activity by type",
            "filteredDescription": "Try a different activity type, or show everything.",
            "filteredTitle": "No activity matches this filter",
            "filters": {
                "all": "All activity",
                "audioGenerated": "Audio",
                "inviteAccepted": "Invites accepted",
                "inviteCreated": "Invites sent",
                "inviteRevoked": "Invites revoked",
                "memberAdded": "Members added",
                "memberRemoved": "Members removed",
                "roleChanged": "Role changes",
                "scriptGenerated": "Scripts",
                "thumbnailGenerated": "Thumbnails"
            },
            "listAria": "Project activity",
            "loading": "Loading activity",
            "next": "Next",
            "pageOf": "Page {page} of {total} · {count} events",
            "previous": "Previous",
            "retry": "Retry",
            "showAll": "Show all activity",
            "someone": "Someone",
            "title": "Activity",
            "types": {
                "audioGenerated": "generated audio",
                "inviteAccepted": "accepted an invite",
                "inviteCreated": "invited someone",
                "inviteRevoked": "revoked an invite",
                "memberAdded": "added a member",
                "memberRemoved": "removed a member",
                "roleChanged": "changed a role",
                "scriptGenerated": "generated a script",
                "thumbnailGenerated": "generated a thumbnail"
            }
        },
        "assets": {
            "accessDenied": "You do not have access to this project's media.",
            "audio": {
                "description": "Music and sound-effect suggestions.",
                "empty": "No audio profile yet."
            },
            "creditCta": "Top up or upgrade to continue",
            "creditTitle": "Not enough credits",
            "generate": "Generate",
            "loading": "Loading assets",
            "overview": {
                "audio": {
                    "count": "{count} audio layer(s)",
                    "empty": "No audio yet.",
                    "open": "Open Audio",
                    "title": "Audio"
                },
                "images": {
                    "count": "{count} image(s)",
                    "empty": "No scene images yet.",
                    "open": "Open Media Library",
                    "title": "Images"
                },
                "more": "More detail: script, visual directions, audio",
                "script": {
                    "empty": "No script yet.",
                    "open": "Edit script",
                    "title": "Script"
                },
                "status": {
                    "analyzing": "Analyzing",
                    "completed": "Completed",
                    "draft": "Draft",
                    "error": "Failed",
                    "generating": "Generating",
                    "pending": "Pending"
                },
                "thumbnail": {
                    "alternatives": "{count} alternative(s)",
                    "empty": "No thumbnail yet.",
                    "open": "View and edit thumbnail",
                    "title": "Thumbnail"
                },
                "transitions": {
                    "empty": "No transitions yet.",
                    "title": "Transitions"
                },
                "visualDirections": {
                    "empty": "No visual directions yet.",
                    "title": "Visual Directions"
                }
            },
            "projectTitle": "Project",
            "quotaCta": "Upgrade for more generations",
            "quotaFallback": "Generation quota exhausted.",
            "quotaTitle": "Generation quota reached",
            "scripts": {
                "description": "Structured per-scene scripts for this project.",
                "empty": "No scripts yet. {hint}",
                "emptyEditor": "Generate the first one.",
                "emptyViewer": "An editor can generate one.",
                "version": "Version {version} · {scenes} scene(s)"
            },
            "viewerNote": "Your role can view assets but not generate or change them."
        },
        "audio": {
            "duration": "{seconds}s",
            "failed": "Failed",
            "fullTrackAria": "Full narration",
            "invalid": "Stale",
            "layerRecords": "{title}: {count} record(s)",
            "missing": "Missing",
            "noMissing": "No missing segments to regenerate",
            "ready": "Ready",
            "regenerateMissing": "Regenerate missing segments",
            "scene": "Scene {n}",
            "sceneNarrationAria": "Scene {n} narration",
            "scenesTitle": "Scenes and narration",
            "staleScript": "Stored narration belongs to another script version; regenerate it from the current script.",
            "storedVersion": "Stored version {version}"
        },
        "collab": {
            "inviteCreated": "Invite created. Share the link below.",
            "inviteFailed": "Failed to create invite.",
            "inviteRevokeFailed": "Failed to revoke invite.",
            "inviteRevoked": "Invite revoked.",
            "memberRemoveFailed": "Failed to remove member.",
            "memberRemoved": "Member removed from the project.",
            "roleChanged": "Role changed to {role}.",
            "roleFailed": "Failed to change role."
        },
        "content": {
            "unsavedMessage": "This script has unsaved changes. Leave without saving?",
            "versionAction": "Version {version}",
            "versionsTitle": "Script versions"
        },
        "expiry": {
            "days": "expires in {days} days",
            "expired": "expired",
            "hours": "expires in {hours, plural, one {# hour} other {# hours}}",
            "minutes": "expires in {minutes, plural, one {# minute} other {# minutes}}"
        },
        "export": {
            "allowanceEditorFailed": "Could not change the allowance. Enter a whole number from 0 to 1000.",
            "allowanceEditorHint": "How many exports this project allows. Only this project changes.",
            "allowanceEditorLabel": "Allowed exports",
            "allowanceEditorReset": "Use plan default",
            "allowanceEditorSave": "Save",
            "allowanceEditorSaved": "Export allowance updated",
            "allowanceLeft": " · {remaining} of {limit} {limit, plural, one {free export} other {free exports}} left",
            "aria": "Export project",
            "blockedAllowance": "You have used your {limit} {limit, plural, one {free export} other {free exports}} for this project.",
            "blockedNothing": "There is nothing to export yet — generate a script or some assets first.",
            "blockedPricing": "Paid exports open once the export price is published. Your free export is unaffected.",
            "costPending": " · cost pending",
            "creditCost": " · {count} credits",
            "export": "Export",
            "failureAllowance": "Refused — the free export was already used.",
            "failureCancelled": "Cancelled — nothing was charged.",
            "failureNone": "Nothing was charged.",
            "filenameFallback": "project",
            "history": "Export history",
            "historyCredits": "{count} credits",
            "preparing": "Preparing…",
            "preparingStatus": "Preparing export…",
            "scopeAria": "Export scope",
            "scopes": {
                "audio": "Audio",
                "full": "Complete (all)",
                "images": "Images",
                "media": "Media + script",
                "script": "Script",
                "seo": "SEO analysis",
                "video": "Video"
            },
            "statusCompleted": "Completed",
            "statusFailed": "Failed",
            "statusInProgress": "In progress",
            "toastAllowance": "You have used your free export for this project.",
            "toastDownloaded": "Export downloaded",
            "toastFailed": "Export failed. Check that assets exist and retry.",
            "toastNothing": "There is nothing to export yet.",
            "toastPricing": "Paid exports open once the export price is published."
        },
        "generation": {
            "credits": "{balance} credits",
            "nouns": {
                "generation": "generation"
            },
            "remaining": "{remaining} {noun} left this month",
            "unlimited": "{feature} is unlimited"
        },
        "header": {
            "actionsAria": "Project actions",
            "archive": "Archive",
            "archiveDescription": "It moves to the project archive and leaves the active list. You can restore it to drafts later.",
            "archiveProject": "Archive project",
            "archiveTitle": "Archive “{title}”?",
            "breadcrumb": "Breadcrumb",
            "created": "Created {time}",
            "dashboard": "Dashboard",
            "duplicate": "Duplicate project",
            "duplicateTitle": "{title} (copy)",
            "editTitleAria": "Edit project title: {title}",
            "idea": "Project idea",
            "keepActive": "Keep active",
            "markAs": "Mark as {status}",
            "projects": "Projects",
            "remove": "Remove…",
            "restore": "Restore",
            "statusMarked": "Project marked {status}.",
            "titleAria": "Project title",
            "updated": "Updated {time}"
        },
        "media": {
            "loading": "Loading media"
        },
        "members": {
            "accountUnavailable": "Account no longer available",
            "choose": "Select",
            "clearPerson": "Clear the selected person",
            "collaborators": "{used} of {limit, plural, one {# collaborator} other {# collaborators}} invited on this project.",
            "copy": "Copy",
            "createInvite": "Create invite",
            "deletedAccount": "Deleted account",
            "done": "Done",
            "emailLabel": "Email address",
            "emailPlaceholder": "collaborator@example.com",
            "errors": {
                "alreadyMember": "Already a member.",
                "limitReached": "Collaborator limit reached on your plan.",
                "pendingExists": "This email already has a pending invite. Revoke it first.",
                "selfInvite": "You cannot invite yourself."
            },
            "invalidDescription": "Expired invites can still be revoked below; revoked and accepted invites are shown for reference.",
            "invalidTitle": "Some invites are no longer valid",
            "inviteByEmail": "Invite by email instead",
            "inviteDescription": "They get {email}added with the role you choose. Owner is never an option.",
            "inviteDescriptionSearch": "Search for the person, pick them, and choose their role. You do not need their address.",
            "inviteDisabledNote": "Invite controls are disabled because only the owner can manage members.",
            "inviteExpiry": "Only you can see this link. It expires {expiry}.",
            "inviteLinkAria": "Invite link",
            "inviteReadyDescription": "We also try to email this link. Email delivery may not be configured yet, so copy the link to be sure.",
            "inviteReadyTitle": "Invite ready for {email}",
            "inviteReadyTitlePerson": "Invite ready for {name}",
            "inviteRoleAria": "Role for the invite",
            "inviteStates": {
                "accepted": "accepted",
                "expired": "expired",
                "pending": "pending",
                "revoked": "revoked"
            },
            "inviteTitle": "Invite a collaborator",
            "invitedByOwner": "invites by owner",
            "joined": "Joined {time}",
            "keepMember": "Keep member",
            "limitCta": "Upgrade your plan",
            "limitDescription": "This project can have {limit, plural, one {# collaborator} other {# collaborators}} on its current plan. {used} of {limit} collaborator slots are in use.",
            "limitTitle": "Member limit reached",
            "linkCopied": "Invite link copied.",
            "linkCopyFailed": "Could not copy automatically. Select the link and copy it manually.",
            "listAria": "Project members",
            "loadErrorFallback": "Try again in a moment.",
            "loadErrorTitle": "Could not load members",
            "loading": "Loading members…",
            "nonOwnerRemoveAria": "Cannot remove {name}",
            "nonOwnerRemoveTooltip": "Only the project owner can remove members.",
            "onlyOwnerInvite": "Only the project owner can invite members.",
            "owner": "Project owner",
            "ownerRemoveAria": "Owner cannot be removed",
            "ownerRemoveTooltip": "Only the project owner can remove members, and the owner cannot be removed.",
            "pendingAria": "Pending invites",
            "pendingDescription": "Expired invites refresh automatically every minute.",
            "pendingEmpty": "No pending invites.",
            "pendingLoading": "Loading invites…",
            "pendingTitle": "Pending invites",
            "refresh": "Refresh",
            "removeAria": "Remove {name}",
            "removeDescription": "{name} immediately loses access to the project.",
            "removeMember": "Remove member",
            "removeTitle": "Remove this collaborator?",
            "removeUnknown": "This member",
            "retry": "Retry",
            "revoke": "Revoke",
            "roleAria": "Role for {name}",
            "roleLabel": "Role",
            "searchEmpty": "No one matches that name or address.",
            "searchLabel": "Find a person",
            "searchLoading": "Searching…",
            "searchPlaceholder": "Name or email",
            "searchResultsAria": "People found",
            "title": "Members",
            "validationEmail": "Enter a valid email address",
            "you": "(you)"
        },
        "notFound": {
            "back": "Back to projects",
            "description": "This project is unavailable, or the link may be incorrect.",
            "title": "Project not found"
        },
        "preview": {
            "emptyDescription": "Generate a script and some assets — they appear here as they land.",
            "emptyTitle": "Nothing to preview yet",
            "fullNarration": "Full narration",
            "fullNarrationAria": "Play the full narration",
            "narrationParts": "{count, plural, one {# part, playing part 1} other {# parts, playing part 1}}",
            "imageAlt": "Scene image",
            "imagesTitle": "Scene images",
            "layerAria": "Play the {title} layer",
            "loading": "Loading preview",
            "missing": {
                "narration": "narration",
                "sceneImages": "scene images",
                "script": "script",
                "thumbnail": "thumbnail"
            },
            "musicLabel": "Music: {title}",
            "narrationAria": "Narration playback",
            "narrationTitle": "Narration",
            "sceneDuration": "Duration",
            "sceneImageAlt": "Scene image {n}",
            "sceneText": "Text",
            "sceneTransition": "Transition",
            "sceneVoiceAria": "Scene {n} narration",
            "scriptDetail": "{scenes} scene(s) · {words} words",
            "scriptTitle": "Script",
            "scriptVersion": "v{version}",
            "seconds": "{seconds}s",
            "sfxLabel": "Effect: {name}",
            "soundDescription": "Hear the music, effects and narration here before exporting.",
            "soundTitle": "Sound and effects",
            "stillMissing": "Still missing: {list}. The preview shows what exists so far.",
            "suggestedNote": "Text suggestions that have not been rendered yet; they play once generated from the Audio tab.",
            "suggestedTitle": "Suggested effects",
            "thumbnailAlt": "Project thumbnail",
            "thumbnailDescription": "The project's cover image.",
            "thumbnailNote": "Review selection only — no saved primary thumbnail.",
            "thumbnailTitle": "Thumbnail",
            "voiceFailed": "Failed",
            "voiceMissing": "Missing",
            "voiceReady": "Ready",
            "voiceStale": "Stale"
        },
        "shell": {
            "loadErrorFallback": "Try again in a moment.",
            "loadErrorTitle": "Could not load this project",
            "retry": "Retry"
        },
        "skeleton": {
            "loading": "Loading project"
        },
        "tabs": {
            "activity": "Activity",
            "assets": "Overview",
            "audio": "Audio",
            "content": "Content",
            "loading": "Loading tab",
            "media": "Media Library",
            "members": "Members",
            "preview": "Preview"
        },
        "time": {
            "unknownDate": "Unknown date",
            "unknownTime": "Unknown time"
        },
        "workflow": {
            "allDone": "Every step is complete",
            "aria": "Production workflow",
            "currentStep": "Current step",
            "loading": "Loading workflow stages",
            "nextAction": "Do this now: {stage}",
            "waitingOnYou": "Waiting on you: {stage}",
            "noStage": "No step yet",
            "openSteps": "All production steps",
            "stageAria": "{label} — {state}",
            "stages": {
                "configuration": {
                    "detail": "{platform} · {tone}{duration}",
                    "duration": " · {seconds}s",
                    "empty": "Not configured",
                    "label": "Configuration"
                },
                "creation": {
                    "detail": "{title}",
                    "empty": "No project loaded",
                    "label": "Project"
                },
                "export": {
                    "blocked": "Generate a script to export",
                    "empty": "Not exported yet",
                    "label": "Export",
                    "ready": "Exported at least once"
                },
                "narration": {
                    "empty": "No narration yet",
                    "label": "Narration",
                    "ready": "Narration ready"
                },
                "preview": {
                    "blocked": "Finish the asset stages to preview the whole project",
                    "label": "Preview",
                    "partial": "Shows what exists so far",
                    "ready": "Everything is in place"
                },
                "sceneImages": {
                    "detail": "{filled} of {slots} image slot(s) filled",
                    "label": "Scene images"
                },
                "script": {
                    "detail": "{scenes} scene(s) · version {version}",
                    "empty": "No script yet",
                    "label": "Script"
                },
                "scriptEdit": {
                    "blocked": "Generate the script first",
                    "edited": "Edited · version {version}",
                    "empty": "No script to edit",
                    "label": "Script edit",
                    "notEdited": "Not edited yet · version {version}"
                },
                "sfx": {
                    "detail": "{count} effect layer(s) ready",
                    "empty": "No sound effects yet",
                    "label": "Sound effects"
                },
                "thumbnail": {
                    "empty": "No thumbnail yet",
                    "label": "Thumbnail",
                    "ready": "Thumbnail ready"
                }
            },
            "states": {
                "blocked": "blocked",
                "completed": "completed",
                "current": "current step",
                "notStarted": "not started"
            },
            "stepProgress": "{index} of {total}"
        }
    };

/** The scalar stage strings are pinned here because the coroutines are functions. */
const FLOOR_STAGES = {
    "labels": {
      "creation": "Project",
      "configuration": "Configuration",
      "script": "Script",
      "script-edit": "Script edit",
      "thumbnail": "Thumbnail",
      "scene-images": "Scene images",
      "narration": "Narration",
      "sfx": "Sound effects",
      "preview": "Preview",
      "export": "Export"
    },
    "creationEmpty": "No project loaded",
    "configurationEmpty": "Not configured",
    "scriptEmpty": "No script yet",
    "scriptEditBlocked": "Generate the script first",
    "scriptEditEmpty": "No script to edit",
    "thumbnailReady": "Thumbnail ready",
    "thumbnailEmpty": "No thumbnail yet",
    "narrationReady": "Narration ready",
    "narrationEmpty": "No narration yet",
    "sfxEmpty": "No sound effects yet",
    "previewBlocked": "Finish the asset stages to preview the whole project",
    "previewReady": "Everything is in place",
    "previewPartial": "Shows what exists so far",
    "exportBlocked": "Generate a script to export",
    "exportReady": "Exported at least once",
    "exportEmpty": "Not exported yet"
  };

/** `@unused` and `@dynamic` are scanner metadata for the i18n usage gate, not copy. */
const copyOnly = <T extends object>(catalog: T): Omit<T, '@unused' | '@dynamic'> => {
    const { '@unused': _unused, '@dynamic': _dynamic, ...copy } = catalog as T & {
        '@unused'?: unknown;
        '@dynamic'?: unknown;
    };
    return copy as Omit<T, '@unused' | '@dynamic'>;
};

function leaves(value: unknown, prefix = ''): Record<string, string> {
    const out: Record<string, string> = {};
    if (value === null || typeof value !== 'object' || Array.isArray(value)) {
        out[prefix] = String(value);
        return out;
    }
    for (const [key, child] of Object.entries(value as Record<string, unknown>)) {
        Object.assign(out, leaves(child, prefix ? `${prefix}.${key}` : key));
    }
    return out;
}

/** Two or more Latin words of three letters or more, separated by a space. */
const PROSE = /[A-Za-z]{3,}(?:[ ][A-Za-z]{3,})+/;

/** String literals left in a `.ts` seam after comments and imports are stripped. */
function stringLiterals(file: string): string[] {
    const source = readFileSync(join(process.cwd(), file), 'utf8')
        .replace(/\/\*[\s\S]*?\*\//g, '')
        .replace(/\/\/[^\n]*/g, '')
        .split('\n')
        .filter((line) => !/^\s*import\b/.test(line))
        .join('\n');
    return [...source.matchAll(/(['"\`])([^'"\`\n]{6,})\1/g)].map((match) => match[2]);
}

describe('AR-031 workspace copy', () => {
    it('the .tsx surface has no English left in the source', () => {
        for (const file of SURFACE) {
            expect(hardcodedCopy(file), file).toEqual([]);
        }
    });

    it('the .ts seams carry no stray English literals', () => {
        for (const file of TS_SEAMS) {
            const prose = stringLiterals(file).filter(
                (text) => PROSE.test(text) && text !== 'use client'
            );
            expect(prose, file).toEqual([]);
        }
    });

    it('the English catalog is verbatim the pre-extraction copy', () => {
        expect(copyOnly(enWorkspace)).toEqual(FLOOR);
    });

    it('the pure stage floor matches the catalog and has no duplicate literals', () => {
        for (const [key, value] of Object.entries(FLOOR_STAGES)) {
            if (typeof value === 'string') {
                expect(EN_STAGE_MESSAGES[key as keyof typeof EN_STAGE_MESSAGES]).toBe(value);
            }
        }
        expect(EN_STAGE_MESSAGES.labels).toEqual(FLOOR_STAGES.labels);
        expect(WORKFLOW_STAGES.map((stage) => stage.label)).toEqual(
            Object.values(EN_STAGE_MESSAGES.labels)
        );
    });

    it('every English key is translated, and nothing is a copy of English', () => {
        const en = leaves(copyOnly(enWorkspace));
        const ar = leaves(copyOnly(arWorkspace));
        expect(Object.keys(en).sort()).toEqual(Object.keys(ar).sort());
        for (const [key, value] of Object.entries(en)) {
            expect(ar[key]?.trim(), `${key} is empty in Arabic`).toBeTruthy();
            if (/^[A-Za-z0-9 .,:\-–—…()'"]+$/.test(value)) {
                expect(ar[key], `${key} is still English`).not.toBe(value);
            }
        }
    });

    it('placeholders survive and the Arabic keeps Latin digits', () => {
        const args = (message: string) =>
            [
                ...new Set(
                    [...message.matchAll(/\{([A-Za-z_][\w]*)\s*[},]/g)].map((match) => match[1])
                ),
            ].sort();
        const ar = leaves(copyOnly(arWorkspace));
        for (const [key, value] of Object.entries(leaves(copyOnly(enWorkspace)))) {
            expect(args(ar[key]!), `${key} placeholders`).toEqual(args(value));
        }
        for (const [key, value] of Object.entries(leaves(copyOnly(arWorkspace)))) {
            expect(value, `${key} uses a bare #`).not.toMatch(/(^|[^{])#/);
        }
    });
});
