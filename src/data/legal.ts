export interface LegalDoc {
  updated?: string;
  intro: string;
  sections: {heading: string;body: string;}[];
}

export const legalDocs: Record<string, LegalDoc> = {
  'Terms of Service': {
    updated: 'Effective 1 September 2026',
    intro:
    'These terms are an agreement between you and LaughHaus. By creating an account or using LaughHaus you agree to them.',
    sections: [
    { heading: 'Who can use LaughHaus', body: 'You must be at least 13 years old (or the minimum age in your country) to use LaughHaus. If you are under 18, you need permission from a parent or guardian.' },
    { heading: 'Your account', body: 'Keep your login details private and give accurate information when you sign up. You are responsible for activity on your account. Tell us straight away if you think someone else has accessed it.' },
    { heading: 'Your content', body: 'You own what you post. By posting, you give LaughHaus a worldwide, non-exclusive, royalty-free licence to host, show, distribute and promote your content on LaughHaus. You can delete content at any time, and the licence ends once it is removed from our systems.' },
    { heading: 'What is not allowed', body: 'Do not post anything illegal, hateful, harassing, sexually explicit, violent or dangerous, and do not post content you do not have the rights to. Do not try to hack, scrape or disrupt the service, or create fake accounts or fake engagement.' },
    { heading: 'Enforcement', body: 'We may remove content or restrict, suspend or close accounts that break these terms or our Community Guidelines. You can appeal decisions from the notification we send you.' },
    { heading: 'Paid features', body: 'Monetization, coins, gifts, subscriptions, the shop and the wallet are not available yet. Separate terms will apply when they launch.' },
    { heading: 'Liability', body: 'LaughHaus is provided "as is". To the extent the law allows, we are not responsible for content posted by other users or for losses you did not cause and could not foresee.' },
    { heading: 'Changes and contact', body: 'We will tell you in the app before important changes take effect. Questions can be sent to legal@laughhaus.com.' }]

  },
  'Privacy Policy': {
    updated: 'Effective 1 September 2026',
    intro: 'This explains what information LaughHaus collects, why we collect it and the choices you have.',
    sections: [
    { heading: 'What we collect', body: 'Account details (name, username, email, mobile number, date of birth), the content you post and messages you send, how you use the app (videos watched, likes, follows, shares, saves and searches) and device information such as model, operating system, language and approximate location from your IP address.' },
    { heading: 'How we use it', body: 'To run your account, personalise your For You feed, keep LaughHaus safe, fix problems, measure performance and, with your permission, send you notifications.' },
    { heading: 'Who we share it with', body: 'Other users see what you choose to make public. We use trusted service providers for hosting, analytics and support who may only use data on our behalf. We share information with authorities only when the law requires it. We do not sell your personal information.' },
    { heading: 'Your choices', body: 'You can make your account private, control who can comment, message, mention, duet or stitch you, turn off personalised recommendations and download or delete your data from Settings.' },
    { heading: 'How long we keep it', body: 'We keep your information while your account is active. When you delete your account, we remove your profile and content within 30 days, except where we must keep some data for legal reasons.' },
    { heading: 'Contact', body: 'Reach our privacy team at privacy@laughhaus.com.' }]

  },
  'Community Guidelines': {
    intro: 'LaughHaus is a place for fun, happiness and good vibes. These guidelines keep it welcoming for everyone.',
    sections: [
    { heading: 'Be kind', body: 'Tease with people, not at them. Bullying, harassment, threats and hateful content targeting people for who they are are not allowed.' },
    { heading: 'Keep it safe', body: 'No dangerous challenges, self-harm content, violence or content that puts anyone at risk — especially minors.' },
    { heading: 'Keep it appropriate', body: 'Nudity and sexually explicit content are not allowed. Keep content suitable for a broad audience.' },
    { heading: 'Be real', body: 'No spam, scams, impersonation, fake engagement or misleading information that could cause harm.' },
    { heading: 'Respect creativity', body: 'Only post content you made or have permission to use. Give credit when you duet, stitch or remix.' },
    { heading: 'If you see something', body: 'Use Report on any video, comment, message or profile. Reports are confidential.' }]

  },
  'Copyright Policy': {
    intro: 'LaughHaus respects the rights of creators and expects everyone to do the same.',
    sections: [
    { heading: 'What is protected', body: 'Original videos, music, images, artwork and writing are protected by copyright. Posting someone else’s work without permission may infringe their rights.' },
    { heading: 'Using sounds', body: 'Sounds from the LaughHaus Sound Library are licensed for use within LaughHaus. Uploading music from other sources may result in muted audio or removal.' },
    { heading: 'Submitting a claim', body: 'Rights holders can submit a claim from Settings → Copyright → Submit a claim. Include your contact details, a description of the work and a link to the content.' },
    { heading: 'Counter-notices', body: 'If your content was removed by mistake, you can file a counter-notice from the removal notification within 14 days.' },
    { heading: 'Repeat infringement', body: 'Accounts that repeatedly infringe copyright will be permanently closed.' }]

  },
  'Cookie Policy': {
    updated: 'Effective 1 September 2026',
    intro: 'LaughHaus uses cookies and similar technologies in the app and on laughhaus.com.',
    sections: [
    { heading: 'Essential', body: 'Keep you signed in, remember your settings (such as Light or Dark mode) and protect your account. These cannot be turned off.' },
    { heading: 'Performance', body: 'Help us understand how the app is used so we can fix bugs and make videos load faster.' },
    { heading: 'Personalisation', body: 'Remember what you enjoy so your feed and recommendations feel more relevant.' },
    { heading: 'Advertising', body: 'Advertising is not live on LaughHaus yet. No advertising cookies are currently used.' },
    { heading: 'Your choices', body: 'Manage optional cookies in Settings → Privacy, or clear them from Settings → Data & Storage → Clear cache.' }]

  },
  'Safety Guidelines': {
    intro: 'Simple ways to stay safe and comfortable on LaughHaus.',
    sections: [
    { heading: 'Protect your info', body: 'Never share your password, home address, school or phone number in videos, comments or messages.' },
    { heading: 'Control your audience', body: 'Use a private account, limit who can message you and restrict comments to people you follow.' },
    { heading: 'Think before you try', body: 'Skip any challenge that could hurt you or others. If it looks dangerous, report it.' },
    { heading: 'Get help', body: 'If you feel unsafe, block the account, report it and talk to someone you trust. In an emergency, contact local emergency services.' }]

  },
  Licenses: {
    intro: 'LaughHaus is built with the help of open-source software. We are grateful to these projects.',
    sections: [
    { heading: 'React', body: 'MIT License. Copyright © Meta Platforms, Inc. and affiliates.' },
    { heading: 'Framer Motion', body: 'MIT License. Copyright © Framer B.V.' },
    { heading: 'Lucide Icons', body: 'ISC License. Copyright © Lucide Contributors.' },
    { heading: 'Recharts', body: 'MIT License. Copyright © Recharts Group.' },
    { heading: 'Inter typeface', body: 'SIL Open Font License 1.1. Copyright © The Inter Project Authors.' }]

  },
  'About LaughHaus': {
    intro: 'LaughHaus — Where Everyone Comes to Laugh.',
    sections: [
    { heading: 'What we are', body: 'A social entertainment platform for fun, happiness and good vibes. Discover, watch, create and share everything from music, dance and travel to food, pets, family moments and everyday life.' },
    { heading: 'What you can do', body: 'Watch videos from 15 seconds to 10 minutes, create with filters, effects, sounds and text, post photos and memes, share stories, join challenges, message friends and build your profile.' },
    { heading: 'Our promise', body: 'A clean, positive space where content is the star, safety comes first and creators are never shown fake numbers.' },
    { heading: 'Contact', body: 'hello@laughhaus.com · press@laughhaus.com' }]

  },
  'Blocking and restricting': {
    intro: 'You decide who can reach you.',
    sections: [
    { heading: 'Block', body: 'Blocked accounts cannot find your profile, see your videos, comment or message you. They are not told. Block from their profile, a comment or a chat.' },
    { heading: 'Restrict', body: 'Restricted accounts can still see your content, but their comments are only visible to them unless you approve them, and their messages go to requests.' },
    { heading: 'Mute', body: 'Muting hides someone’s videos and stories from your feeds without unfollowing them.' },
    { heading: 'Manage your list', body: 'See and undo blocks from Settings → Privacy → Blocked accounts.' }]

  },
  'Content safety': {
    intro: 'How LaughHaus keeps your feed positive.',
    sections: [
    { heading: 'Review', body: 'Uploads are checked automatically and by trained reviewers for anything that breaks our Community Guidelines.' },
    { heading: 'Restricted mode', body: 'Turn on Restricted mode in Content Preferences to limit content that may not be suitable for everyone.' },
    { heading: 'Filter words', body: 'Hide comments containing words you choose from Content Preferences → Filtered words.' },
    { heading: 'Not interested', body: 'Long-press any video and choose Not interested to see less like it.' }]

  },
  'Why is my video still processing?': {
    intro: 'Most videos finish processing within a minute.',
    sections: [
    { heading: 'Longer videos take longer', body: 'Videos up to 10 minutes can take a few minutes, especially on slower connections.' },
    { heading: 'Stay connected', body: 'Keep LaughHaus open and your connection on until the upload bar finishes.' },
    { heading: 'Still stuck?', body: 'Find the video in your drafts and tap Retry. If it keeps failing, contact support.' }]

  },
  'How do I change who can comment?': {
    intro: 'You can change this for your whole account or for a single video.',
    sections: [
    { heading: 'For your account', body: 'Go to Settings → Privacy → Comments and choose Everyone, People you follow or No one.' },
    { heading: 'For one video', body: 'Before posting, toggle Allow comments. After posting, open the video, tap More and choose Comment settings.' }]

  },
  'Recovering an account you lost access to': {
    intro: 'We will help you get back in.',
    sections: [
    { heading: 'Reset your password', body: 'On the sign in screen, tap Forgot password and follow the one-time code sent to your email.' },
    { heading: 'No access to your email', body: 'Contact support with your username and mobile number. We will verify ownership before restoring access.' },
    { heading: 'If you were hacked', body: 'After you are back in, change your password, turn on two-factor authentication and log out of other devices.' }]

  },
  'What counts as a completed view?': {
    intro: 'Completion shows how many viewers watched to the end.',
    sections: [
    { heading: 'Views', body: 'A view is counted when a video plays for at least one second. Replays by the same person count once per session.' },
    { heading: 'Completed views', body: 'A completed view is counted when someone reaches the last second of your video.' }]

  }
};