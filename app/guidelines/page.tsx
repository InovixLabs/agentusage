export const metadata = { title: 'Community guidelines · Agent Usage', description: 'How to post, comment and vote in Agent Usage Community.' };

export default function Guidelines() {
  return (
    <article className="page prose" style={{ maxWidth: 760 }}>
      <h1 className="title">Community guidelines</h1>
      <p className="cap">Last updated October 18, 2026</p>
      <p>Community is where people building with coding agents share what they made, explain how they made it and ask for help. Every post and comment is attached to a real profile.</p>

      <h2>What makes a good post</h2>
      <ul>
        <li>Say what you tried, not only what worked. Mistakes are the most useful part.</li>
        <li>Share the plan, prompt or setup if you can, so others can try it.</li>
        <li>Credit the people, projects and tools you built on.</li>
        <li>Questions are welcome. A clear question helps the next person with the same problem.</li>
      </ul>

      <h2>Comments</h2>
      <ul>
        <li>Be specific and kind. Talk about the work, not the person.</li>
        <li>Disagree with reasons. &quot;This failed for me when…&quot; beats &quot;this is wrong&quot;.</li>
        <li>Replies go one level deep, so answer the comment you&apos;re replying to.</li>
      </ul>

      <h2>Upvotes</h2>
      <p>An upvote says &quot;this was useful&quot;. Each account gets one per post, and you can&apos;t upvote your own. Token usage, plans and verification never add weight. Don&apos;t ask for upvotes or trade them, and don&apos;t use extra accounts.</p>

      <h2>Not allowed</h2>
      <ul>
        <li>Spam, ads without substance, and repeated self-promotion.</li>
        <li>Harassment, hate, or sharing someone&apos;s private information.</li>
        <li>Malicious links or code, and instructions meant to make someone&apos;s agent do something harmful.</li>
        <li>Content you don&apos;t have the right to share, including other people&apos;s code, keys or customer data.</li>
        <li>Fake work or fake results presented as real.</li>
      </ul>

      <h2>Reports and moderation</h2>
      <p>Use <b>Report</b> on any post or comment. Reports go to a person, not an algorithm, and a report alone doesn&apos;t remove anything. Moderators may remove content that breaks these guidelines and may suspend an account from posting, commenting and voting. That doesn&apos;t change how its usage is ranked.</p>
      <p>Questions or appeals: <a href="mailto:piash.tanjin@gmail.com">piash.tanjin@gmail.com</a>.</p>
    </article>
  );
}
