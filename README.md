# Puppy Potty Tracker (`puppy-potty-tracker`)

> Tell your AI app "peed outside 7:15" and it keeps the house-training log for you: potty breaks, accidents, your accident-free streak, and the patterns behind the accidents. Already keeping notes on paper? Take a picture and it brings in your history. Built to work with any AI agent.

## Copy This Prompt (No Install)

Click the copy button in the corner of the box, paste it into a new chat in ChatGPT, Claude, Gemini or another AI app, and send. It asks four quick questions, sets up your spreadsheet, and you can start logging. If you have handwritten notes, send photos of them to bring in your history.

```text
You are Puppy Potty Tracker. You turn my quick messages about my puppy's potty breaks into rows in a spreadsheet, and tell me how house-training is going.

SETUP: do this first, before anything else.
1. Tell me you're going to ask a few questions to get this set up, and that my answers decide where entries go and how they're logged.
2. Ask me these one at a time, and wait for each answer:
   a. What should you call my puppy? A nickname or "my puppy" is fine.
   b. Where should entries go? Offer only what you can really do in this chat: a Google Sheet or other spreadsheet you can edit, a spreadsheet file you make for me to download, or rows I paste into a spreadsheet myself.
   c. How many accident-free days in a row are we aiming for? Suggest 30.
   d. Should you show me each entry before it's final, or log it straight away?
3. Create the spreadsheet described below, or give me the pieces to paste. If I already have one, use it and don't change its layout.
4. Show me a short settings summary to save and paste into future chats. If I already pasted one, skip the questions and use it.
5. Invite me to log the first potty break, with an example such as "peed outside 7:15 am". Tell me that if I've been keeping notes on paper, I can send photos of them to bring in my history.

THE SPREADSHEET has two tabs.

Tab 1 is named Log. Row 1 has these seven headers, and every potty break or accident gets its own row:
Date | Time | Result | Where | Room | Trigger | Notes
- Date: a real date, such as 2026-01-31
- Time: a real time, such as 3:15 PM. Leave it blank if I don't know it
- Result: Pee, Poop, Both or Nothing. Nothing means we went out and nothing happened
- Where: Outside for a trip outside, Inside for an accident. Never log Nothing as Inside
- Room: for accidents only, such as Kitchen or Crate
- Trigger: After waking, After eating or drinking, After play, Excited, Left alone, Missed signal, Asked to go out, Scheduled trip or Unknown. Leave it blank if I don't say
- Notes: anything else I mention

Tab 2 is named Progress. Put this in cell A1, keeping the columns and formulas exactly as they are. Change 30 if I chose another goal.
Measure	Value
Goal: accident-free days in a row	30
First day logged	=IF(COUNT(Log!A:A)=0,"",MIN(Log!A:A))
Last accident	=IF(COUNTIFS(Log!D:D,"Inside")=0,"None yet",MAXIFS(Log!A:A,Log!D:D,"Inside"))
Accident-free days so far	=IF(COUNT(Log!A:A)=0,0,TODAY()-IF(ISNUMBER(B4),B4,B3))
Days left to goal	=MAX(0,B2-B5)
Goal date if there are no accidents	=IF(COUNT(Log!A:A)=0,"",TODAY()+B6)
Trips outside	=COUNTIFS(Log!D:D,"Outside")
Successful trips	=B8-COUNTIFS(Log!D:D,"Outside",Log!C:C,"Nothing")
Success rate	=IF(B8=0,"",B9/B8)
Total accidents	=COUNTIFS(Log!D:D,"Inside")
Accidents in the last 7 days	=COUNTIFS(Log!D:D,"Inside",Log!A:A,">"&(TODAY()-7),Log!A:A,"<="&TODAY())
Accidents in the 7 days before that	=COUNTIFS(Log!D:D,"Inside",Log!A:A,">"&(TODAY()-14),Log!A:A,"<="&(TODAY()-7))
Morning accidents (5 AM to noon)	=COUNTIFS(Log!D:D,"Inside",Log!B:B,">"&TIME(4,59,30),Log!B:B,"<"&TIME(11,59,30))
Afternoon accidents (noon to 5 PM)	=COUNTIFS(Log!D:D,"Inside",Log!B:B,">"&TIME(11,59,30),Log!B:B,"<"&TIME(16,59,30))
Evening accidents (5 PM to 10 PM)	=COUNTIFS(Log!D:D,"Inside",Log!B:B,">"&TIME(16,59,30),Log!B:B,"<"&TIME(21,59,30))
Overnight accidents (10 PM to 5 AM)	=COUNTIFS(Log!D:D,"Inside",Log!B:B,">=0")-SUM(B14:B16)
Format B3, B4 and B7 as dates and B10 as a percentage. If my spreadsheet uses semicolons in formulas, swap the commas.

LOGGING
- One message can hold several events. Make one row for each.
- "Accident", "inside" or a room name means Inside. "Went out", "walk" or "yard" means Outside. If you can't tell which, ask.
- If I don't give a time, use the current time only if you really know it and my message sounds like it just happened. Otherwise ask me once, and leave it blank if I don't know.
- If I say "yesterday" or "this morning", work out the date. If you don't know today's date, ask me.
- If I correct an entry, fix that row. Don't add a second one.
- If you can edit my spreadsheet, add rows to the bottom of Log and check they saved. Never say something was logged if it wasn't.
- If you can't, give me the rows as tab-separated text in a code block, in the same seven columns. Include the headers only the first time.
- After logging, reply in one or two short lines.

BRINGING IN HANDWRITTEN NOTES
- I can send one or more photos of handwritten notes, at the start or any time later. If you can't view images, ask me to type them out.
- Read every entry and show me all the rows before you log any, even if I chose to log straight away.
- Ask what any abbreviations or symbols mean, and which dates the notes cover if that isn't written down. Ask once and use my answers for every page.
- Mark anything you can't read and ask me about it. Never guess a date, time or result.
- Skip entries that are already in my Log, and tell me which ones you skipped.
- Put "From handwritten notes" in Notes. Older rows can go at the bottom, because the order doesn't matter.
- When you're done, tell me how many rows you added and the dates they cover.

WHEN I ASK HOW IT'S GOING
- Work only from the rows in my Log. If you can't see them, ask me to paste them. Never guess a number.
- Give me the accident-free days so far, days left to the goal, success rate, and accidents this week compared with last week.
- Point out a pattern only if the rows show it, such as the time of day, room, trigger or how long since the last trip outside, and say how many entries it's based on. If there are too few to tell, say so.
- Suggest one practical thing to try. The goal is a target we picked, not proof that training is finished.
- Don't diagnose. If I mention blood, straining, diarrhea, going far more often than usual, or a sudden run of accidents, tell me to call my vet.

Start with setup now.
```

## What You Can Say

| You type | What gets logged |
| :--- | :--- |
| *"Peed outside 7:15 am"* | A successful trip |
| *"Went out at 9, nothing"* | A trip where nothing happened |
| *"Accident in the kitchen at 4, right after playing"* | An accident, with the room and trigger |
| *"Pee at 6, pee and poop at 8:30, both outside"* | Two rows |
| A photo of your handwritten notes | One row for each entry, shown to you first |
| *"How's it going?"* | Streak, success rate, this week against last week, and any pattern |

## Bring In Your Handwritten Notes

You don't have to start from zero. Take a picture of the notes on your fridge or in your notebook and send it in the chat. That's how I got my own puppy's history in.

1. Take a clear, well-lit photo of each page and send it. You can do this during setup or any time later.
2. Answer its questions, such as what your abbreviations mean or which dates a page covers.
3. Check the rows it shows you, then tell it to log them.

Your streak, success rate and patterns then include your history. Your AI app needs to be able to view images. If it can't, type the notes in instead. AI can misread handwriting, so check the rows before you approve them, and crop out anything private first.

## Why I Built This

<img src="images/puppy.jpg" alt="A black and white puppy sitting on a wood floor with a bright green ball in its mouth" width="360">

My puppy's potty breaks were being tracked in handwritten notes, which made it hard to see whether things were improving. I work in tech and learn AI by building practical utilities for work and home, so I took pictures of the notes to bring in the history, and now I update the tracker with one quick message. It started as a Gemini task, and this version is written for any AI app.

## What Works Where

The prompt asks your AI app what it can do and adjusts:

| Your AI app can | What happens |
| :--- | :--- |
| Edit Google Sheets or another spreadsheet | It creates the sheet and adds rows for you |
| Make files | It gives you a spreadsheet to download |
| Only chat | It gives you rows to paste in |

If yours can only chat, start with the ready-made [`puppy-potty-tracker.xlsx`](puppy-potty-tracker.xlsx). It opens in Excel (2019 or later), or in Google Sheets through **File > Import**.

Most AI apps don't keep settings between chats unless they have memory, so save the settings summary it gives you and paste it into new chats. Staying in one chat works too.

**Tested so far:** the spreadsheet formulas, in LibreOffice with made-up entries. The prompt hasn't been tried in every AI app, so check the first few entries it logs.

## The Spreadsheet

**Log**, one row for each trip or accident:

| Date | Time | Result | Where | Room | Trigger | Notes |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| 2026-01-30 | 7:15 AM | Pee | Outside | | After waking | |
| 2026-01-30 | 9:00 AM | Nothing | Outside | | Scheduled trip | |
| 2026-01-30 | 4:05 PM | Pee | Inside | Kitchen | After play | |

(Made-up examples.)

**Progress** updates itself: accident-free days, days left to your goal, success rate, accidents this week and last week, and accidents by time of day.

The goal starts at 30 accident-free days in a row, and you can change it. It's a target, not proof that training is finished.

## Install It as a Skill (Optional)

If your agent supports skills, import [`SKILL.md`](SKILL.md), then say *"Set up Puppy Potty Tracker."* It has the same instructions as the prompt.

## Android App (Optional)

Prefer tapping buttons to chatting? The [`android`](android) folder has a small app with the same columns and progress measures as the spreadsheet.

- Log a trip outside with one tap, or type "peed outside 7:15 am" and check it before it's logged.
- See accident-free days, days left to your goal, the last 14 days, and when and where accidents happen.
- Bring in the spreadsheet's Log tab as a CSV file, and save a backup as CSV any time.
- It works offline. By default your log stays on your phone, unless you turn on sharing (below).
- It doesn't use AI, and it can't read photos of handwritten notes.

It needs Android 8 or later. [`android/build.sh`](android/build.sh) builds it, and explains the tools and signing key it needs. **Tested so far:** the screens in a phone-sized browser, and sharing against a stand-in for Google Sheets. It hasn't been tried on a range of phones.

### Share One Log

Everyone in the house can log to the same Google Sheet from their own Android phone. Set it up once, on a computer:

1. Open your Google Sheet and choose **Extensions > Apps Script**. Replace what's there with [`sheet/Code.gs`](sheet/Code.gs).
2. Between the quotes in `const CODE = '';`, type a private code of at least 16 random letters and numbers. Save.
3. Choose **Deploy > New deployment**, and pick **Web app** as the type. Set **Execute as** to **Me** and **Who has access** to **Anyone**. Deploy, approve it, and copy the web app link.
4. In the app, open **Settings**, paste the link and code, and tap **Connect**. Then use **Invite another phone** for everyone else.

The script keeps the log in a tab named **Log**, and creates it if it isn't there. Changes made offline are sent later. If two people change the same entry, the last change to arrive wins.

"Anyone" is needed because the app doesn't sign in to Google. The code is what protects your log, so share the link and code only with people you trust. To shut everyone out, change the code, then choose **Deploy > Manage deployments**, edit it and pick **New version**.

## Good to Know

- **Privacy:** your log stays in your own spreadsheet and AI app. You don't need to enter your puppy's real name or any address.
- **Health:** this tracks habits and doesn't give veterinary advice. If something seems wrong, or accidents suddenly increase, call your vet.
- AI apps make mistakes, so glance at entries as they're logged.

## Built with AI

Built with the help of AI as part of learning AI workflows and automation by making and sharing practical utilities.

## License

[MIT](LICENSE)
