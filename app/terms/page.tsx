export const metadata = { title: 'Terms · Agent Usage' };

export default function Terms() {
  return (
    <article className="page prose" style={{ maxWidth: 760 }}>
      <h1 className="title">Terms of service</h1>
      <p className="cap">Last updated October 18, 2026</p>

      <h2>The service</h2>
      <p>Agent Usage is a place to show what you build with AI: a public profile with your projects, a community for posts and discussion, and reported token usage of AI coding agents. Numbers are self-reported by each person&apos;s companion and are not verified by Anthropic, OpenAI or other providers unless marked verified. Rankings reflect reported usage, not coding ability or provider billing.</p>

      <h2>Fair use</h2>
      <ul>
        <li>Report only your own usage, from devices you use.</li>
        <li>Don&apos;t edit logs, fabricate records or otherwise manipulate the leaderboard. Implausible data may be flagged, hidden or removed.</li>
        <li>Don&apos;t abuse the service, such as by overloading it or attempting to access other people&apos;s accounts.</li>
      </ul>

      <h2>What you post</h2>
      <ul>
        <li>You keep the rights to what you publish. You give us permission to host and show it on Agent Usage, and to show its title, excerpt and cover where your work is listed.</li>
        <li>Post only what you have the right to share. Credit the people and tools you built on.</li>
        <li>Follow the <a href="/guidelines">community guidelines</a>. Moderators may remove posts or comments that break them, and may suspend accounts from posting, commenting and voting.</li>
      </ul>

      <h2>Your account</h2>
      <p>You can make your usage private, unpublish or delete your posts, delete your usage or ask us to delete your account at any time (see the <a href="/privacy">privacy policy</a>). We may suspend accounts that break these terms.</p>

      <h2>No warranty</h2>
      <p>The service is provided as is, without warranties of any kind, and may change or be discontinued. To the extent permitted by law, we aren&apos;t liable for any loss arising from its use.</p>

      <h2>Contact</h2>
      <p><a href="mailto:piash.tanjin@gmail.com">piash.tanjin@gmail.com</a></p>
    </article>
  );
}
