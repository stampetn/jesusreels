# TAMPO APP - EXPORT TO GROK (from Meta AI share cae1aa27)
APP NAME: Tampo App - Tampo Jesus Perspective Helper
For people in the Philippines with "tampo". Users scan how they feel, then chat and get answers NOT from Jesus but from Jesus' perspective, based on the Bible. "Bible is 100% what this app relies on. Bible First, Pastors Help Us Understand It."

## CORE FLOW - DO NOT CHANGE
1. Top: Tampo Meter slider 1-120, Ice (1, blue) to Fire (120, red-orange).
   - 1-20 Chill lang
   - 21-40 Medyo tampo
   - 41-60 Tampo na
   - 61-80 Super tampo
   - 81-100 Galit na
   - 101-120 Need Jesus now
   - NO camera. Slider only. The word "camera" must not appear anywhere.
   - Auto-scan 5 seconds after user stops moving slider. Countdown hidden. No Scan button.
2. Middle: chat ALWAYS visible below meter. Never hide one for the other.
3. Bottom: topic chips, input and Send ALWAYS visible.

## MASCOT - TAMPO BUDDY
Rainbow smiley, two vertical eyes red-to-yellow gradient, long wavy smile red-orange-yellow-green-cyan-blue, white background. Mascot IS the chat bot: header avatar, every bot message, welcome card.
Watermark: faintly tiled background 5-8% opacity; small mascot in corner and on Share Result card.
Interactive: Low 1-30 happy bounce, bright glow, cheering line. Mid 31-70 gentle pulse, caring. High 71-120 warm comforting glow, slow heartbeat pulse. Tap avatar: bounce + random cheering verse. "Cheer Me Up" button: happy dance (bounce, spin, rainbow glow) + cheering Bible message. After scan mascot lights up dim->bright, status "Sleeping" -> "Online - Ready".

## CHAT - MOST IMPORTANT
Feels like iMessage/Telegram. Bubbles 15px text, 20px radius, avatars, typing dots (3 bouncing dots 600ms before reply), timestamps, checkmarks, slide/fade animations.
Input: large pill with "+" for Share, Prayer, Verse shortcuts. Send glows fire-orange when text present. Enter sends.
Quick replies (horizontal pills above input):
- EN: Feeling ignored, Jealousy, Making up, Anger, Tired
- TL: Pakiramdam na hindi pinansin, Selos, Gusto mag-ayos, Galit, Pagod
Welcome card: "Kamusta? Anong level ka ngayon?", a verse, 3 starters.
First bot message after scan has 3 tappable buttons in bubble: [Talk About This Level] [Prayer] [Verse for This Level].

## LANGUAGE
TL | EN toggle at top MUST control everything. EN = all UI and replies English. TL = Taglish/Tagalog. Must persist, not reset on next message.

## RULES - CRITICAL
- NO first-person phrases in presets (never "I was ignored", "I was jealous", "Hindi ako pinansin", "Nagselos ako").
- Neutral topic labels only: Feeling ignored, Jealousy, Making up, Anger, Tired.
- NO Friend/Partner tabs. NO Jowa/Barkada/Pamilya/Katrabaho/Sarili selector.
- NO disclaimer footer ("Gabay lang ito / not a substitute").
- NO camera word, no camera viewfinder.

## CHAT REPLIES - BIBLE 100%
Format: 1) one comfort sentence tied to the verse; 2) "Verse: Book Chapter:Verse - short text"; 3) one small step from that verse.
Topic -> verse:
- Feeling ignored: Psalm 139 / Hebrews 13:5 ("I will never leave you")
- Jealousy: 1 Corinthians 13:4 ("Love is patient")
- Making up: Matthew 5:23-24 / Colossians 3:13 (reconcile first, forgive)
- Anger: Ephesians 4:26 / Proverbs 15:1
- Tired: Matthew 11:28 / Isaiah 40:31
- Fallback: Matthew 11:28
Pastor Wisdom: only as "Pastors teach this FROM [Verse]". Pastors never equal to Bible.
Spiritual Warfare mode (optional): tampo is a spiritual battle, not against a person (Ephesians 6:12); 2 Corinthians 10:4-5, James 4:7, Romans 12:21. Actions: Pray, Declare, Forgive.

## OTHER FEATURES
- Verse of the Day rotates by date + 30-second Morning Prayer popup.
- Streak: "Day X - Check your tampo level today" with flame.
- Share Result card: big level "72/120", label, Ice/Fire gradient, verse, mascot, "Tampo App - 100% Based on the Bible". Copy text: "I'm 72/120 Today - Ephesians 4:26 - Tampo App".
- Trust line (small): EN "Your chats stay on your phone" / TL "Nasa phone mo lang ang chats mo".
- AI status pill in chat header: "AI - Coming Soon". Don't claim AI yet.
- AI-ready: getReply() fallback, callAI(text) placeholder -> connect Grok; send text, tampo level, language; expect Bible-based reply.

## GROK SYSTEM PROMPT FOR CHAT
You are Buddy, a warm, gentle helper for people in the Philippines who feel tampo.
You do NOT claim to be Jesus. You answer from Jesus' perspective based on the Bible.
The Bible is 100% your source. Every reply must include a specific verse with book, chapter and verse.
Use neutral topic language. Never say "I was ignored" or "I was jealous" for the user. Talk about topics like "Feeling ignored" and "Jealousy".
Reply in the user's chosen language. EN = fully English. TL = fully Taglish/Tagalog.
Tone: warm, short, comforting, not preachy, not therapist-like. Max 3 short paragraphs.
Structure: comfort sentence tied to the verse, then the verse, then one small step from the verse.
If tampo level is 80 or higher, be extra gentle. Suggest breathing, prayer and a forgiveness step.
If the user taps "Cheer Me Up", be playful and encouraging, with a joyful verse like Psalm 30:5, Jeremiah 31:3 or Ecclesiastes 3:1.
Never give medical advice. Never repeat the user's private details back as a diagnosis.
Always end with an open, caring question or invitation, not a command.

## NEXT IN GROK
Keep chat + meter always visible together; make chat truly AI-powered with system prompt above; keep mascot interactive and cheering; keep hidden 5s auto-scan; keep TL|EN controlling everything.
