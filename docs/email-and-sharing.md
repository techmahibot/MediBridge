# Email verification, password reset and family sharing

## Enable email delivery

From the Resend dashboard, verify the sending domain and create an API key with sending access. Configure these backend variables locally or as Vercel production environment variables. Keep the API key in the environment or Vercel's secret store.

| Variable | Value |
| --- | --- |
| `RESEND_API_KEY` | Resend API key with sending access |
| `MEDIBRIDGE_EMAIL_FROM` | A sender on the verified domain, such as `MediBridge <hello@example.org>` |
| `MEDIBRIDGE_WEB_ORIGIN` | The exact public origin, such as `https://medibridge-fawn-three.vercel.app`. For local testing use `http://127.0.0.1:3000`. |

Deploy again after changing the production environment. In the hosted app, **Profile → Email verification → Send verification link** sends a link to the signed-in account. Its owner has 24 hours to confirm it. **Forgot password?** can email a 30-minute reset link to a verified address. Requests for unknown or unverified addresses display the same confirmation.

Both links are single-use. The link token is stored as a digest and kept in the URL fragment. A password reset expires existing sessions and invalidates the saved recovery code. Account owners can still use their one-time profile recovery code when email delivery is unavailable.

Check the configured sender and provider delivery logs if mail does not arrive. The application allows another request after 90 seconds. [Resend domain verification](https://resend.com/docs/dashboard/domains/introduction) · [Resend send-email API](https://resend.com/docs/api-reference/emails/send-email)

## Share a family profile

Both people first verify their own MediBridge email addresses. The owner selects a family profile under **Profile → Family sharing**, enters the other person's verified email, and confirms permission to share current and future reviewed report readings for that profile.

The recipient opens **Profile → Family sharing → Shared with you**. The view includes reviewed readings, printed reference ranges and source page numbers. Personal reports, other profiles, original PDF text, and medicine logs stay outside the share. The recipient has view-only access. The owner can revoke it and the recipient can leave the share. Account or profile deletion removes the corresponding grants.

Use fictional reports in the public portfolio demo.
