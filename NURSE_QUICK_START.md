# DARSI - Quick Start Guide for Nurses

> **This system is designed to be SIMPLE. If it feels complicated, you're using it wrong.**

## The Basics (30 seconds)

```
You → "Find patient Milo"
DARSI → Shows patient info
You → "Show medications"
DARSI → Lists current meds
Done!
```

## 5 Common Tasks

### 1. Look up a patient
**What you say:**
- "Find John Smith"
- "Search for patient Maria"
- "Patient Milo"

**DARSI does:** Searches database, shows matching patients

---

### 2. Get patient overview (Most Common)
**What you say:**
- "How is John doing?"
- "Show patient summary"
- "Patient status?"

**DARSI does:** Shows in ONE view:
- Active conditions
- Current medications
- Known allergies
- Risk level

**Use this first before anything else.**

---

### 3. Check allergies (BEFORE medication changes)
**What you say:**
- "Allergies for John?"
- "Any drug allergies?"
- "Can we give aspirin?"

**DARSI does:** Lists all known allergies

⚠️ **ALWAYS do this before medication decisions.**

---

### 4. See medication history
**What you say:**
- "What meds is John on?" → Gets CURRENT meds only
- "Show all medications John has ever taken" → Gets COMPLETE history

**DARSI does:** 
- Current: Only active medications
- Complete: Active + stopped meds (with stop dates & why)

---

### 5. Monitor patient status
**What you say:**
- "Monitor John"
- "Full patient assessment"
- "Risk level?"

**DARSI does:** Gives dashboard:
- Active conditions (top 5)
- Active medications (top 5)
- Critical allergies flagged
- Overall risk: Critical/High/Moderate/Low
- Recommended actions

---

## Pro Tips

✓ **After searching for a patient, you don't need to say their name again:**
```
You → "Find Milo"
You → "Show medications"  (DARSI remembers Milo)
You → "Any allergies?" (Still Milo)
```

✓ **Use patient lookup by SSN if you have it:**
```
You → "Patient SSN 999-76-6866"
DARSI → Finds that patient
```

✓ **Flag critical findings yourself:**
If DARSI shows something unusual, note it immediately and escalate.

---

## What DARSI Does NOT Do

❌ Prescribe medications (That's the doctor's job)
❌ Diagnose conditions (That's the doctor's job)
❌ Make medical decisions (You and the doctor do that)
❌ Make up patient data (Only shows what's in database)

---

## If Something Feels Wrong

1. **Double-check patient name** - Did you search the right person?
2. **Look at the ID** - Each patient has a unique ID
3. **Ask for full history** - Use "show all medications" not just "current"
4. **If data is missing** - Contact IT to verify database is current

---

## Common Phrases DARSI Understands

| You want... | Say... |
|---|---|
| Find a patient | "Find John" / "Search Maria" / "Patient Milo" |
| Patient overview | "How is John?" / "Patient status?" |
| Current meds | "What's John on?" / "Medications?" |
| All meds (ever) | "Show all medications John has taken" |
| Allergies | "John's allergies?" / "Any allergies?" |
| Conditions | "What conditions does John have?" |
| Full check | "Monitor John" / "Full assessment" |
| By SSN | "Find patient SSN 999-76-6866" |

---

## Remember

- **You are in control.** DARSI just retrieves information.
- **Always verify critical info** before acting on it.
- **If unsure, ask.** It's better to double-check than make a mistake.
- **Patient safety first.** This tool helps you do your job better, not replace your judgment.

---

## Questions?

- System not responding? Check if server is running: `npm run dev`
- Patient not found? Verify spelling or try SSN lookup
- Data looks wrong? Check with your supervisor or IT team
