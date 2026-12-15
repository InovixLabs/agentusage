export const metadata = { title: 'Privacy · Agent Usage' };

export default function Privacy() {
  return (
    <article className="page prose" style={{ maxWidth: 760 }}>
      <h1 className="title">Privacy policy</h1>
      <p className="cap">Last updated October 18, 2026</p>

      <h2>What we collect</h2>
      <ul>
        <li><b>Your Google account basics</b> when you sign in: name, email address and profile picture URL. We use them only to identify your account.</li>
        <li><b>Your profile</b>: your public name (handle), display name, headline, about text, location, links, country, goal, and whether your agent usage is public.</li>
        <li><b>What you publish</b>: projects (with any screenshots), posts and their images, comments, upvotes and reports you file. Drafts are private to you until you publish them.</li>
        <li><b>Usage counts from the companion</b> (<code>agentusage</code> CLI): for each coding tool, model and UTC day, the number of input, cache-write, cached and output tokens and of requests, the size of the largest request and response, an event ID and collector version.</li>
        <li><b>Fraud-check fingerprints</b>: a one-way hash over each day&apos;s requests, up to 20 truncated hashes of request IDs, and a hash of the companion&apos;s own files. They reveal no content and are used only to detect edited, copied or tampered data.</li>
        <li><b>Device details</b>: the device name you connect and when it last synced.</li>
        <li><b>Optional verification</b>: if you run <code>agentusage verify</code>, a one-way hash of the provider account ID, your plan name and whether the provider&apos;s email matches yours. For Claude, also the share of your weekly limit used at that moment, compared with your reported Claude tokens. Login tokens used for verification are discarded immediately and never stored.</li>
      </ul>

      <h2>What we never collect</h2>
      <p>Prompts, responses, source code, file paths, repository names, transcripts, raw logs, passwords, cookies or API keys. The companion is open source, and <code>agentusage preview</code> prints exactly what it would upload.</p>

      <h2>How it&apos;s used and shared</h2>
      <p>Your handle, display name, headline, about text, location, links, projects, published posts and comments are public on your profile and in Community. Upvotes are counted publicly but not shown by name. Your agent usage (token totals, tools and models) is public only if you turn it on; then it appears on the leaderboard and your profile&apos;s Usage tab. Publishing a post never makes your usage public.</p>
      <p>We notify people inside Agent Usage when someone comments on their post or replies to their comment. We don&apos;t sell data or use it for advertising. We use a session cookie only to keep you signed in. Reports are seen only by moderators.</p>

      <h2>Your choices</h2>
      <ul>
        <li>Make your agent usage private at any time from <a href="/dashboard/privacy">Privacy</a>.</li>
        <li>Unpublish or delete any post, and edit or delete any comment you wrote, from <a href="/dashboard/writing">My writing</a> or the post page. Deleting a post also deletes its comments and upvotes.</li>
        <li>Disconnect a device, or use <b>Delete my usage</b> in <a href="/dashboard/usage">Usage and devices</a> to remove every usage record.</li>
        <li>To delete your account entirely, email <a href="mailto:piash.tanjin@gmail.com">piash.tanjin@gmail.com</a>.</li>
      </ul>

      <h2>Contact</h2>
      <p>Questions: <a href="mailto:piash.tanjin@gmail.com">piash.tanjin@gmail.com</a>.</p>
    </article>
  );
}
