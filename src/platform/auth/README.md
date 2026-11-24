# Auth

**Shared framework** Available to all three features.

Manages Better Auth accounts and sessions. Supplies the verified actor to feature modules. Campaign ownership checks live in [campaigns](../../features/recruitment/campaigns/README.md) and collaboration membership checks live in [collaborations](../../features/delivery/README.md).

## Inputs

| Operation | Inputs |
| --- | --- |
| `register` | Name, email, password, and role (`builder` or `contributor`) |
| `signIn` / `signOut` | Sign-in credentials or current session |
| `getActor` | Session cookie |

## Outputs

- Authenticated operations receive `Actor { userId, role }` from the verified session. Public routes can continue with an anonymous actor when there is no valid session.
- Resource guards confirm access using stored ownership or participant records. Protected operations return `UNAUTHENTICATED` for a missing session and `NOT_FOUND` for an inaccessible private resource.

## Acceptance criteria

- Register one builder and one contributor. Each can sign in and receives the stored role. Signing out invalidates access to protected operations for that session.
- Changing a user ID or role in submitted form data never changes the verified actor.
- A second builder cannot edit a campaign they do not own. A third account cannot open a collaboration or access its media.
- Protected Server Actions and Route Handlers enforce permissions when called directly, even if the UI has already hidden the action.
