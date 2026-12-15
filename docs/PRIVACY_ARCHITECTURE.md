# Privacy architecture

`/settings/privacy` uses the existing Web Supabase session. Local browser preferences use `tovarix-cookie-consent-v1`; login and offline data still use the existing essential storage. Browser choices are independent of account marketing or analytics preferences. At present these choices do not enable any vendor scripts or provider messages.

`privacy_account` checks that the authenticated ID matches the request scope and that the session still exists for that account. The pinned SECURITY DEFINER function writes consensual preference history and a single deletion request per account. The account export includes Auth ID, email, creation date, full preference history and deletion-request status. It excludes store rows, credentials and Auth session data. The settings page displays the latest 50 changes.

CONTROL's privacy section reviews account deletion requests and appends translated draft revisions. Both RPCs require the existing live SUPER_ADMIN/AAL2 check. Audit entries record action, actor and request or revision identifier, with no draft body. A review is an acknowledgment. Draft content is rendered as text, and app roles cannot update history directly. Approved publication, broader account-rights workflows and AI opt-out require further implementation and legal review.
