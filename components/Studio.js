"use client";
import { takeFocus, scrollToSoon } from "../lib/hubFocus";
import familyJourney from "../functions/familyJourney";
import missionPresentation from "../functions/missionPresentation";

import { useEffect, useState, useRef } from "react";
import { httpsCallable } from "firebase/functions";
import QRCode from "qrcode";
import { firebaseConfigured, functions } from "../lib/firebase";
import { generateFamilyPuzzleCartoonRemote, publishExperienceRemote, generateExperienceArtworkRemote, updateExperienceRemote, reorderExperienceRemote, uploadFamilyPhoto, removeFamilyPuzzle, reshuffleFamilyPuzzleLayout, createCheckoutSessionRemote } from "../lib/morivoData";
import LinkifiedText from "./LinkifiedText";
import FamilyEditor from "./FamilyEditor";
import FamilyAccommodation from "./FamilyAccommodation";
import staysDomain from "../functions/stays";
import {isDayTripType,isMultiDayTripType} from "../lib/tripTypes";
import familiesDomain from "../functions/families";
import {SampleUpgradePanel} from "./SampleUpgrade";
import {assignPuzzlePieces} from "../functions/puzzlePlan";
import {isLockedSample,sampleFlow,SAMPLE_MISSION_LIMIT} from "../lib/plans";
import ExperienceShare from "./ExperienceShare";
import {showToast} from "../lib/toast";
import {missionLabels} from "../lib/experienceGuidance";
import missionAnswers from "../functions/missionAnswers";
import { getCurrentPosition, geocodeAddress } from "../lib/geo";
import { pieceAtGridIndex } from "../lib/familyPuzzle";
import { enableOrganizerPushNotifications, pushSupported } from "../lib/push";
import {tx,txf,missionLabelsFor,getDir} from "../lib/i18n";
import { askConsent, consentGiven, rememberConsent } from "./ConsentDialog";
import {useFamilyPuzzle,useFamilyPuzzleStatus} from "../lib/useFamilyPuzzle";
import coordination from "../functions/coordination";
import CalendarField from "./CalendarField";
import {moveTripStart,setTripEnd,daysBetween} from "../lib/tripDates";
import {publicBaseUrl} from "../lib/publicUrl";

export default function Studio({ experience, setExperience, setView, t, lang, onManageFamily }) {
  const he=lang==="he",labels=missionLabelsFor(lang);
  const [justPublished,setJustPublished]=useState(false);
  useEffect(()=>{if(justPublished)document.getElementById("experience-share")?.scrollIntoView({behavior:"smooth",block:"center"})},[justPublished]);
  const s = t.studio;
  const [puzzleFamily,setPuzzleFamily]=useState("");
  const puzzleFamilyId=experience.families?.find(f=>f.id===puzzleFamily)?.id||experience.families?.[0]?.id||null;
  const {puzzle:familyPuzzle,rawPuzzle}=useFamilyPuzzle(experience,puzzleFamilyId);
  const puzzleStatus=useFamilyPuzzleStatus(experience);
  const [puzzleDrawing,setPuzzleDrawing]=useState(false);
  // The uploaded family photo becomes a cartoon for the puzzle (functions/familyPuzzleCartoon.js).
  async function drawPuzzle(){
    if(!experience.id)return;
    // The photo leaves Morivo for an AI provider only after the organizer agrees, every time.
    const ok=await askConsent({dir:getDir(lang),title:tx(lang,"ליצור איור לפאזל?","Create a puzzle illustration?"),
      body:[tx(lang,"כדי ליצור איור לפאזל, נשלח את התמונה שבחרת אל OpenAI (ואם השירות לא זמין, אל Google).","To create a puzzle illustration, we will send the selected photo to OpenAI (or Google, if OpenAI is unavailable)."),
        tx(lang,"אפשר לדלג על יצירת האיור, והפאזל ישתמש בתמונה עצמה.","You can skip this step, and the puzzle will use the photo itself.")],
      confirmLabel:tx(lang,"לשלוח וליצור איור","Send and create"),cancelLabel:tx(lang,"דילוג","Skip")});
    if(!ok)return;
    setPuzzleDrawing(true);setPuzzlePhotoError("");
    try{await generateFamilyPuzzleCartoonRemote(experience.id,puzzleFamilyId)}
    catch(err){setPuzzlePhotoError(tx(lang,"האיור לא הצליח הפעם. הפאזל משתמש בינתיים בתמונה עצמה, ואפשר לנסות שוב.","The illustration didn't work this time. The puzzle uses the photo for now - you can try again."))}
    finally{setPuzzleDrawing(false)}
  }
  const [titleDraft,setTitleDraft]=useState(experience.name||"");
  useEffect(()=>setTitleDraft(experience.name||""),[experience.id,experience.name]);
  useEffect(()=>{setPuzzlePhotoPreview(null);setPuzzlePhotoError("");setPuzzleShuffleError("")},[puzzleFamilyId]);
  const flow = experience.flow || [];
  // The experience hub can ask for a mission to be open (lib/hubFocus.js).
  const [selected, setSelected] = useState(() => { const f = takeFocus("mission"); return f && flow.some(m => m.id === f) ? f : flow[0]?.id || null; });
  const [saving, setSaving] = useState(false);
  const [locating, setLocating] = useState(false);
  const [addressInput, setAddressInput] = useState("");
  const [geocoding, setGeocoding] = useState(false);
  const [geocodeError, setGeocodeError] = useState("");
  const [revising, setRevising] = useState(false);
  const [revisePrompt, setRevisePrompt] = useState(() => takeFocus("ai") || "");
  useEffect(() => { if (takeFocus("add")) scrollToSoon(".atomBar button"); else if (revisePrompt) scrollToSoon(".reviseBar input, .reviseBar textarea"); else if (selected && selected !== flow[0]?.id) scrollToSoon(".flowNode.selected"); }, []);
  const [publishing, setPublishing] = useState(false);
  const [saveError, setSaveError] = useState(false);
  const [qrImgUrl, setQrImgUrl] = useState(null);
  const [scrollToInspector, setScrollToInspector] = useState(false);
  const inspectorRef = useRef(null);
  const titleInputRef = useRef(null);
  const [puzzlePhotoSaving, setPuzzlePhotoSaving] = useState(false);
  const [puzzlePhotoError, setPuzzlePhotoError] = useState("");
  const [puzzlePhotoPreview, setPuzzlePhotoPreview] = useState(null);
  useEffect(()=>()=>{if(puzzlePhotoPreview)URL.revokeObjectURL(puzzlePhotoPreview)},[puzzlePhotoPreview]);
  const [puzzleShuffling, setPuzzleShuffling] = useState(false);
  const [puzzleShuffleError, setPuzzleShuffleError] = useState("");
  const [puzzleRemoving, setPuzzleRemoving] = useState(false);
  const [flightAlertsState, setFlightAlertsState] = useState("idle");
  const [paying, setPaying] = useState(false);
  const [payError, setPayError] = useState("");
  // Set when the server answers a publish attempt with "payment comes first" - it is the server
  // that decides whether payment applies and for how many participants, never this component.
  const [paymentInfo, setPaymentInfo] = useState(null);
  useEffect(() => { setPaymentInfo(null); }, [experience.id]);
  // Stripe sends the organizer back here after a successful payment; the webhook that actually
  // marks the experience paid can land a moment later than the redirect itself, so this flag
  // covers that gap instead of the publish button briefly flashing "pay again."
  const [justReturnedFromPayment, setJustReturnedFromPayment] = useState(() =>
    typeof window !== "undefined" && new URLSearchParams(window.location.search).get("paid") === "1"
  );
  useEffect(() => {
    if (justReturnedFromPayment && experience.paid) setJustReturnedFromPayment(false);
  }, [justReturnedFromPayment, experience.paid]);

  const atom = flow.find((x) => x.id === selected) || null;

  useEffect(() => { setAddressInput(atom?.address || ""); setGeocodeError(""); }, [atom?.id]);

  useEffect(() => {
    if (scrollToInspector && atom && inspectorRef.current) {
      inspectorRef.current.scrollIntoView({ behavior: "smooth", block: "start" });
      titleInputRef.current?.focus();
      setScrollToInspector(false);
    }
  }, [scrollToInspector, atom]);

  useEffect(() => {
    if (atom?.type === "map" && atom.qrCode) {
      QRCode.toDataURL(atom.qrCode, { margin: 1, width: 160, color: { dark: "#050b13", light: "#ffffff" } })
        .then(setQrImgUrl)
        .catch(() => setQrImgUrl(null));
    } else {
      setQrImgUrl(null);
    }
  }, [atom?.qrCode, atom?.type]);

  function generateQr() {
    if (!Number.isFinite(atom?.lat) || !Number.isFinite(atom?.lng)) return;
    patch({ qrCode: `https://www.google.com/maps/search/?api=1&query=${atom.lat},${atom.lng}` });
  }

  useEffect(() => {
    if (!selected && flow[0]) {
      setSelected(flow[0].id);
    }

    if (selected && !flow.some((x) => x.id === selected)) {
      setSelected(flow[0]?.id || null);
    }
  }, [flow, selected]);

  async function persist(next) {
    setExperience(next);

    if (
      firebaseConfigured &&
      next.id &&
      !next.id.startsWith("local-") &&
      next.id !== "thailand-demo"
    ) {
      setSaving(true);
      setSaveError(false);
      try {
        const oldIds=(experience.flow||[]).map(m=>m.id),newIds=(next.flow||[]).map(m=>m.id);
        const reordered=oldIds.length===newIds.length&&oldIds.every(id=>newIds.includes(id))&&JSON.stringify(oldIds)!==JSON.stringify(newIds);
        if(reordered){await reorderExperienceRemote(next.id,newIds,oldIds);return;}
        await updateExperienceRemote(next.id, {
          flow: next.flow,
          name: next.name,
          story: next.story,
          type: next.type,
          location: next.location,
          people: next.people,
          flights: next.flights || [],
          ...(next.families?.length?{families:next.families}:{}),
          ...(next.startDate ? { startDate: next.startDate, endDate: next.endDate || "" } : {}),
          adultsCount: next.adultsCount || 0,
          childrenCount: next.childrenCount || 0,
          ...("destinationNights" in next ? { destinationNights: next.destinationNights || null } : {}),
        });
      } catch (e) {
        setExperience(experience);
        setSaveError(true);
        showToast(s.saveFailed(e.message));
      } finally {
        setSaving(false);
      }
    }
  }

  function patch(values) {
    if (!atom) return;

    const nextFlow = flow.map((x) =>
      x.id === atom.id ? { ...x, ...values, ...(Object.hasOwn(values,"text")?{summary:""}:{}) } : x
    );

    persist({ ...experience, flow: nextFlow });
  }

  function addFlight() {
    const flights = [...(experience.flights || []), { id: `flight-${Date.now()}`, flightNumber: "", date: "", time: "", direction: "outbound" }];
    persist({ ...experience, flights });
  }

  function updateFlight(flightId, values) {
    const flights = (experience.flights || []).map((f) => f.id === flightId ? { ...f, ...values } : f);
    persist({ ...experience, flights });
  }

  function removeFlight(flightId) {
    const flights = (experience.flights || []).filter((f) => f.id !== flightId);
    persist({ ...experience, flights });
  }

  async function setCheckpointHere() {
    setLocating(true);
    try {
      const { lat, lng } = await getCurrentPosition();
      patch({ lat, lng });
    } catch (e) {
      showToast(e.message);
    } finally {
      setLocating(false);
    }
  }

  async function findByAddress() {
    if (!addressInput.trim()) return;
    setGeocoding(true);
    setGeocodeError("");
    try {
      const { lat, lng } = await geocodeAddress(addressInput.trim());
      patch({ lat, lng, address: addressInput.trim() });
    } catch (e) {
      setGeocodeError(e.message);
    } finally {
      setGeocoding(false);
    }
  }

  async function reviseWithAI() {
    if (!revisePrompt.trim()) return;
    if (!flow.length) return showToast(s.addAtLeastOneMission);
    setRevising(true);
    try {
      const revise = httpsCallable(functions, "reviseExperience");
      const result = await revise({ flow, instruction: revisePrompt.trim(), prompt: experience.story, location: experience.location, lang: experience.lang });
      await persist({ ...experience, flow: locked ? sampleFlow(result.data.flow) : result.data.flow });
      setRevisePrompt("");
    } catch (e) {
      showToast(e.message);
    } finally {
      setRevising(false);
    }
  }

  // A free sample (functions/plans.js) holds its first missions only.
  const locked = isLockedSample(experience);
  // Flights and hotels belong to multi-day family trips only (an older experience that already
  // has some keeps them, so they can still be edited or removed).
  const multiDayTrip = isMultiDayTripType(experience.type);
  const showFlights = multiDayTrip || (experience.flights || []).length > 0;
  const sampleFull = locked && flow.length >= SAMPLE_MISSION_LIMIT;
  function sampleLimitToast() {
    showToast(tx(lang, "בחוויה לדוגמה יש משימה אחת לדוגמה. שדרגו כדי לקבל את כל המסלול.", "A sample has one example mission. Upgrade to get the whole journey."));
  }

  function add(type) {
    if (sampleFull) { sampleLimitToast(); return; }
    const newAtom = {
      id: `${type}-${Date.now()}`,
      type,
      title: s.newMissionTitle(labels[type]),
      text: "",
      reward: `100 ${s.pointsSuffix}`,
      points: 100,
      ...(type === "branch" ? { options: [
        { id: `opt-${Date.now()}-1`, label: "", next: "" },
        { id: `opt-${Date.now()}-2`, label: "", next: "" },
      ] } : {}),
      ...(type === "quiz" ? { options: ["", "", ""], answer: "" } : {}),
    };

    persist({
      ...experience,
      flow: [...flow, newAtom],
    });

    setSelected(newAtom.id);
    setScrollToInspector(true);
  }

  function addBranchOption() {
    if (!atom) return;
    const options = [...(atom.options || []), { id: `opt-${Date.now()}`, label: "", next: "" }];
    patch({ options });
  }

  function updateBranchOption(optionId, values) {
    if (!atom) return;
    const options = (atom.options || []).map((o) => o.id === optionId ? { ...o, ...values } : o);
    patch({ options });
  }

  function removeBranchOption(optionId) {
    if (!atom) return;
    patch({ options: (atom.options || []).filter((o) => o.id !== optionId) });
  }

  function addQuizOption() {
    if (!atom) return;
    patch({ options: [...(atom.options || []), ""] });
  }

  function updateQuizOption(index, value) {
    if (!atom) return;
    const prevValue = (atom.options || [])[index];
    const options = (atom.options || []).map((o, i) => (i === index ? value : o));
    const answer = atom.answer !== "" && atom.answer === prevValue ? value : atom.answer;
    patch({ options, answer });
  }

  function removeQuizOption(index) {
    if (!atom) return;
    const removed = (atom.options || [])[index];
    const options = (atom.options || []).filter((_, i) => i !== index);
    const answer = atom.answer !== "" && atom.answer === removed ? "" : atom.answer;
    patch({ options, answer });
  }

  function addLinkOption() {
    if (!atom) return;
    const options = [...(atom.options || []), { id: `opt-${Date.now()}`, name: "", why: "", url: "" }];
    patch({ options });
  }

  function updateLinkOption(optionId, values) {
    if (!atom) return;
    const options = (atom.options || []).map((o) => o.id === optionId ? { ...o, ...values } : o);
    patch({ options });
  }

  function removeLinkOption(optionId) {
    if (!atom) return;
    patch({ options: (atom.options || []).filter((o) => o.id !== optionId) });
  }

  function setQuizCorrect(index) {
    if (!atom) return;
    patch({ answer: (atom.options || [])[index] || "" });
  }

  function move(direction) {
    if (!atom) return;

    const currentIndex = flow.findIndex((x) => x.id === atom.id);
    const targetIndex = currentIndex + direction;

    if (targetIndex < 0 || targetIndex >= flow.length) return;

    const nextFlow = [...flow];
    [nextFlow[currentIndex], nextFlow[targetIndex]] = [
      nextFlow[targetIndex],
      nextFlow[currentIndex],
    ];

    persist({ ...experience, flow: nextFlow });
  }

  function remove() {
    if (!atom) return;
    if (!window.confirm(s.confirmDelete(atom.title))) return;

    const nextFlow = flow.filter((x) => x.id !== atom.id);

    persist({
      ...experience,
      flow: nextFlow,
    });

    setSelected(nextFlow[0]?.id || null);
  }

  function duplicate() {
    if (!atom) return;
    if (sampleFull) { sampleLimitToast(); return; }

    const copy = { ...atom, id: `${atom.type}-${Date.now()}` };
    const index = flow.findIndex((x) => x.id === atom.id);
    const nextFlow = [...flow.slice(0, index + 1), copy, ...flow.slice(index + 1)];

    persist({ ...experience, flow: nextFlow });
    setSelected(copy.id);
  }

  // Charges before the FIRST publish only - once experience.paid is true it stays true, so
  // re-publishing after an edit never charges again. Demo mode (no Firebase) has no real payment
  // processor to charge, so it skips straight to publish() like every other demo-mode action here.
  async function payAndContinue() {
    if (paying || !firebaseConfigured) { publish(); return; }
    setPaying(true); setPayError("");
    try {
      const base = publicBaseUrl();
      const { url, alreadyPaid } = await createCheckoutSessionRemote(experience.id, `${base}?paid=1`, base) || {};
      if (alreadyPaid) { setPaying(false); publish(); return; }
      if (url) { window.location.href = url; return; }
      setPayError(tx(lang,"לא ניתן היה להתחיל את התשלום. נסו שוב.","Couldn't start checkout. Please try again."));
      setPaying(false);
    } catch (e) {
      setPayError(e.message);
      setPaying(false);
    }
  }

  async function publish() {
    if (publishing) return;

    if (!flow.length) {
      showToast(s.addAtLeastOneMission);
      return;
    }

    if (!firebaseConfigured) {
      setExperience({
        ...experience,
        status: "live",
        joinCode: "MORIVO26",
      });

      showToast(s.publishedDemo("MORIVO26"), "success");
      return;
    }

    setPublishing(true);
    try {
      const result = await publishExperienceRemote(experience);
      if (result?.paymentRequired) { setPaymentInfo(result); return; }
      if (result?.sampleLocked) { document.getElementById("sample-upgrade")?.scrollIntoView({ behavior: "smooth", block: "start" }); return; }
      // Participants see the trip cartoon on their map: make sure it matches the trip as published
      // (cached server-side, so this costs nothing when the trip text hasn't changed).
      if (!experience.visualTheme || experience.visualTheme === "auto") generateExperienceArtworkRemote(experience.id).catch(() => {});

      setPaymentInfo(null);
      setExperience({
        ...experience,
        status: "live",
        joinCode: result.joinCode,
      });

      setJustPublished(true);
    } catch (e) {
      showToast(e.message);
    } finally {
      setPublishing(false);
    }
  }

  return (
    <section className="grid2 studioPage">
      <div className="panel studioWorkspace">
        {locked&&<SampleUpgradePanel experience={experience} lang={lang}/>}
        {justPublished&&<ExperienceShare onManageFamily={onManageFamily} experience={experience} lang={lang} setView={setView} afterPublish/>}
        <div className="studioHeader"><div><div className="tag">
          {s.savingTag} · {saving ? s.saving : saveError ? s.saveErrorTag : s.saved}
        </div><h2>{experience.name || s.untitled}</h2></div><div className={"savePill "+(saveError?"error":saving?"saving":"saved")}><i></i>{saving ? s.saving : saveError ? s.saveErrorTag : s.saved}</div></div>

        <div className="tripDetails">
          <div className="tag">{s.tripDetailsTag}</div>
          <label>{tx(lang,"כותרת החוויה","Experience title")}<input value={titleDraft} maxLength={160} onChange={e=>setTitleDraft(e.target.value)}/></label>
          <button disabled={saving||!titleDraft.trim()||titleDraft.trim()===experience.name} onClick={()=>persist({...experience,name:titleDraft.trim()})}>{tx(lang,"שמירת הכותרת","Save title")}</button>
          {experience.families?.length?<><FamilyEditor dayTrip={isDayTripType(experience.type)} onManageFamily={onManageFamily} value={experience.families} lang={lang} disabled={!!experience.joinCode} onChange={families=>{const sum=familiesDomain.totals(families);persist({...experience,families,adultsCount:sum.adults,childrenCount:sum.children,people:sum.adults+sum.children})}}/></>:<>
          <div className="fieldRow">
            <div>
              <label>{s.adultsLabel}</label>
              <input type="number" min="0" value={experience.adultsCount || 0}
                onChange={(e) => persist({ ...experience, adultsCount: Math.max(0, Number(e.target.value) || 0) })} />
            </div>
            <div>
              <label>{s.childrenLabel}</label>
              <input type="number" min="0" value={experience.childrenCount || 0}
                onChange={(e) => persist({ ...experience, childrenCount: Math.max(0, Number(e.target.value) || 0) })} />
            </div>
          </div>
          </>}
          <div className="fieldRow">
            <div>
              <label>{t.aiCreator.startDate}</label>
              <CalendarField min={familyJourney.dateKey()} value={experience.startDate || ""} lang={lang} dir={getDir(lang)} label={t.aiCreator.startDate}
                onChange={(v) => persist(moveTripStart(experience, v))} />
            </div>
            {(experience.endDate || flow.some((m) => Number(m.day) > 1)) && <div>
              <label>{t.aiCreator.endDate}{daysBetween(experience.startDate, experience.endDate) > 0 && <> · {t.aiCreator.tripLength(daysBetween(experience.startDate, experience.endDate))}</>}</label>
              <CalendarField value={experience.endDate || ""} min={experience.startDate} lang={lang} dir={getDir(lang)} label={t.aiCreator.endDate}
                onChange={(v) => persist(setTripEnd(experience, v))} />
            </div>}
          </div>
          <FamilyAccommodation experience={experience} lang={lang} disabled={saving} onNightsChange={(destinationNights) => { const next = { ...experience, destinationNights }; persist({ ...next, flow: staysDomain.retimeFlow(next) }); }} />
          {flow.some((m) => Number(m.day) > 0) && <p className="contextHint">{tx(lang,"המשימות נפתחות לפי ימים, החל מתאריך ההתחלה. שינוי התאריך מזיז את כל הטיול, כולל קישורי המלונות.","Missions open day by day, counted from the start date. Changing it moves the whole trip, hotel links included.")}</p>}
          {!showFlights ? null : locked ? <p className="sampleLockLine"><span aria-hidden="true">🔒</span>{tx(lang,"מספרי טיסות והתראה למארגן יום לפני הטיסה, בגרסה המלאה","Flight numbers and organizer alerts the day before the flight, in the full version")}</p> : <>
          <label>{s.flightsLabel}</label>
          {(experience.flights || []).map((f) => (
            <div className="flightRow" key={f.id}>
              <input placeholder={s.flightNumberPlaceholder} value={f.flightNumber || ""} onChange={(e) => updateFlight(f.id, { flightNumber: e.target.value })} />
              <input type="date" value={f.date || ""} onChange={(e) => updateFlight(f.id, { date: e.target.value })} />
              <input type="time" value={f.time || ""} onChange={(e) => updateFlight(f.id, { time: e.target.value })} />
              <select value={f.direction || "outbound"} onChange={(e) => updateFlight(f.id, { direction: e.target.value })}>
                <option value="outbound">{s.flightOutbound}</option>
                <option value="return">{s.flightReturn}</option>
                <option value="internal">{s.flightInternal}</option>
              </select>
              <button className="danger" onClick={() => removeFlight(f.id)}>✕</button>
            </div>
          ))}
          <button type="button" onClick={addFlight}>+ {s.addFlight}</button>
          {(experience.flights || []).length > 0 && pushSupported && (
            <button
              type="button"
              className="flightAlertsBtn"
              disabled={flightAlertsState === "asking" || !!experience.organizerPushToken}
              onClick={async () => {
                if (!experience.id) return showToast(tx(lang,"שמרו את החוויה קודם.","Save the experience first."));
                setFlightAlertsState("asking");
                try {
                  await enableOrganizerPushNotifications(experience.id);
                  setExperience({ ...experience, organizerPushToken: true });
                  setFlightAlertsState("on");
                } catch (e) {
                  showToast(e.message);
                  setFlightAlertsState("idle");
                }
              }}
            >
              {experience.organizerPushToken
                ? (tx(lang,"🔔 התראות טיסה פעילות","🔔 Flight alerts on"))
                : flightAlertsState === "asking"
                  ? "…"
                  : (tx(lang,"🔔 קבלת התראות על שינויים בטיסות","🔔 Get notified about flight changes"))}
            </button>
          )}
          </>}
        </div>

        {locked?<p className="sampleLockLine"><span aria-hidden="true">🔒</span>{tx(lang,"פאזל משפחתי מאויר של 8 חלקים, בגרסה המלאה","An illustrated 8-piece family puzzle, in the full version")}</p>:<div className="familyPuzzleBox">
          <div className="tag">{s.familyPuzzleTag}</div>
          {experience.families?.length>1&&<div className="puzzleFamilyPicker" role="tablist" aria-label={tx(lang,"הפאזל של המשפחה","Family puzzle")}>
            <span className="puzzleFamilyPickerTitle">{txf(lang,"פאזל נפרד לכל משפחה · {0} מתוך {1} עם תמונה","A separate puzzle for each family · {0} of {1} with a photo",experience.families.filter(f=>puzzleStatus[f.id]).length,experience.families.length)}</span>
            <div className="puzzleFamilyChips">{experience.families.map((f,i)=><button key={f.id} type="button" role="tab" aria-selected={puzzleFamilyId===f.id} className={"puzzleFamilyChip"+(puzzleFamilyId===f.id?" selected":"")+(puzzleStatus[f.id]?" done":"")} disabled={puzzlePhotoSaving||puzzleRemoving||puzzleShuffling} onClick={()=>setPuzzleFamily(f.id)}>
              <span aria-hidden="true">{puzzleStatus[f.id]?"✓":"📷"}</span>{f.name||txf(lang,"משפחה {0}","Family {0}",i+1)}{i===0&&<small>{tx(lang,"שלכם","yours")}</small>}
            </button>)}</div>
          </div>}
          {experience.families?.length>1&&<p className="puzzleFamilyNow">{txf(lang,"מעלים עכשיו את הפאזל של: {0}","Now setting the puzzle for: {0}",experience.families.find(f=>f.id===puzzleFamilyId)?.name||"")}</p>}
          <p className="rosterHint">{tx(lang,"בחרו תמונה לכל משפחה. החלקים ייחשפו אוטומטית עם ההתקדמות, או לפי מספרי חלקים שתשייכו למשימות. הפאזל יופיע בעמוד האחרון בספר.","Choose a photo for each family. Pieces reveal automatically with progress, or by piece numbers you assign to missions. The puzzle appears on the last book page.")}</p>
          {!experience.id&&<p className="quizNoCorrect">⚠ {tx(lang,"שמרו את החוויה כדי להעלות תמונה (החוויה עדיין לא קיבלה מזהה).","Save the experience first to upload a photo (it doesn't have an ID yet).")}</p>}
          <label className="familyPuzzleUpload">{puzzlePhotoSaving?s.saving:rawPuzzle?.url?s.familyPuzzleReplace:s.familyPuzzleUpload}
            <input type="file" accept="image/jpeg,image/png,image/webp" disabled={!experience.id||puzzlePhotoSaving} onChange={async e=>{
              const file=e.target.files?.[0];if(!file)return;
              setPuzzlePhotoPreview(URL.createObjectURL(file));
              setPuzzlePhotoSaving(true);setPuzzlePhotoError("");
              let uploaded=false;try{await uploadFamilyPhoto(experience.id,file,puzzleFamilyId);uploaded=true}catch(err){setPuzzlePhotoError(err.message)}finally{setPuzzlePhotoSaving(false);e.target.value=""}
              if(uploaded)drawPuzzle();
            }}/>
          </label>
          {puzzlePhotoPreview&&!rawPuzzle?.url&&<div className="celebrationCartoonPreview">
            <img src={puzzlePhotoPreview} alt={s.familyPuzzleTag}/>
          </div>}
          {puzzlePhotoError&&<p className="quizNoCorrect">⚠ {puzzlePhotoError}</p>}
          {!rawPuzzle?.url&&<p className="puzzleMissing" role="status">⚠ {familyPuzzle?tx(lang,"חסרה תמונה משפחתית. עד שתעלו אחת, הפאזל מורכב מאיור הטיול.","The family photo is missing. Until you upload one, the puzzle is made from the trip illustration."):tx(lang,"חסרה תמונה משפחתית, וחלקי הפאזל ריקים כרגע. העלו תמונה משפחתית כדי שהפאזל יתמלא.","The family photo is missing, so the puzzle pieces are empty for now. Upload a family photo to fill them.")}</p>}
          {rawPuzzle?.url&&(rawPuzzle.cartoonUrl
            ?<p className="rosterHint">🎨 {tx(lang,"הפאזל מורכב מאיור של התמונה המשפחתית.","The puzzle is made from an illustration of your family photo.")}</p>
            :puzzleDrawing
              ?<p className="sampleBuilding"><i aria-hidden="true"></i>{tx(lang,"מאיירים את התמונה המשפחתית... זה לוקח כדקה.","Illustrating your family photo... this takes about a minute.")}</p>
              :<button type="button" onClick={drawPuzzle}>🎨 {tx(lang,"איור התמונה לפאזל","Illustrate the photo for the puzzle")}</button>)}
          {familyPuzzle?.url&&(()=>{
            const total=familyPuzzle.totalPieces||8,cols=4,rows=Math.ceil(total/cols);
            return <div className="celebrationCartoonBox">
              <div className="familyPuzzleGrid studioPuzzlePreview" style={{gridTemplateColumns:`repeat(${cols},1fr)`,"--tile-ar":(familyPuzzle.aspect||cols/rows)*rows/cols}}>
                {Array.from({length:total},(_,gridIdx)=>gridIdx).map(gridIdx=>{
                  const n=pieceAtGridIndex(familyPuzzle.layout,total,gridIdx);
                  const col=gridIdx%cols,row=Math.floor(gridIdx/cols);
                  return <div className="puzzleTile" key={gridIdx}>
                    <div className="puzzleTileImage" style={{backgroundImage:`url(${familyPuzzle.url})`,backgroundSize:`${cols*100}% ${rows*100}%`,backgroundPosition:`${cols>1?col/(cols-1)*100:0}% ${rows>1?row/(rows-1)*100:0}%`}}/>
                    <span className="puzzlePieceNumber">{n}</span>
                  </div>;
                })}
              </div>
              {rawPuzzle?.url&&<><button type="button" disabled={puzzleShuffling} onClick={async()=>{
                setPuzzleShuffling(true);setPuzzleShuffleError("");
                try{await reshuffleFamilyPuzzleLayout(experience.id,total,puzzleFamilyId)}catch(err){setPuzzleShuffleError(err.message)}finally{setPuzzleShuffling(false)}
              }}>{puzzleShuffling?s.saving:s.shufflePuzzleBtn}</button>
              <button type="button" disabled={puzzleRemoving} onClick={async()=>{
                setPuzzleRemoving(true);setPuzzleShuffleError("");
                try{await removeFamilyPuzzle(experience.id,puzzleFamilyId);setPuzzlePhotoPreview(null)}catch(err){setPuzzleShuffleError(err.message)}finally{setPuzzleRemoving(false)}
              }}>{puzzleRemoving?s.saving:s.familyPuzzleRemove}</button></>}
              {puzzleShuffleError&&<p className="quizNoCorrect">⚠ {puzzleShuffleError}</p>}
            </div>;
          })()}
          <div className="puzzleSplit">
            <button type="button" disabled={flow.length===0} onClick={()=>{
              const next=assignPuzzlePieces(flow,familyPuzzle?.totalPieces||8);
              const placed=next.filter(m=>m.puzzlePiece).length;
              persist({...experience,flow:next});
              showToast(placed?txf(lang,"{0} חלקי הפאזל חולקו לאורך הטיול.","{0} puzzle pieces were spread along the trip.",placed):tx(lang,"יש מעט משימות, ולכן הפאזל ייחשף לפי ההתקדמות הכללית.","There are few missions, so the puzzle reveals with overall progress."),"success");
            }}>🧩 {tx(lang,"חלוקה אוטומטית של החלקים למשימות","Spread the pieces over the missions")}</button>
            <small>{tx(lang,"החלק הראשון ביום הראשון, האחרון ביום האחרון, והשאר מפוזרים לאורך הימים.","The first piece on day one, the last on the final day, the rest spread over the days.")}</small>
          </div>
        </div>}

        <p className="contextHint">{tx(lang,"בחרו תחנה קיימת מהרשימה כדי לערוך אותה, או הוסיפו משימה חדשה מהאפשרויות הבאות.","Select a stop below to edit it, or add a new mission using these options.")}</p>
        <div className="atomBar">
          {["photo", "video", "map", "quiz", "puzzle", "note", "reward", "story", "branch"].map(
            (type) => (
              <button key={type} onClick={() => add(type)} aria-disabled={sampleFull || undefined} className={sampleFull ? "sampleDisabled" : undefined}>
                ＋ {labels[type]}
              </button>
            )
          )}
        </div>

        {firebaseConfigured && flow.length > 0 && (
          <div className="reviseBar">
            <input
              placeholder={s.revisePlaceholder}
              value={revisePrompt}
              onChange={(e) => setRevisePrompt(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && reviseWithAI()}
              disabled={revising}
            />
            <button disabled={revising || !revisePrompt.trim()} onClick={reviseWithAI}>
              {revising ? s.revising : s.revise}
            </button>
          </div>
        )}

        <div className="flow">
          {!flow.length && (
            <div className="emptyBuilder">
              <b>{s.emptyTitle}</b>
              <span>{s.emptySub}</span>
            </div>
          )}

          {[...flow.filter(coordination.isCoordinationMission),...coordination.journeyFlow(flow)].map((item, index) => (
            <div key={item.id} className="flowWrap">
              <button
                className={
                  "flowNode " + (item.id === selected ? "selected" : "")
                }
                onClick={() => setSelected(item.id)}
              >
                <small>{coordination.isCoordinationMission(item)?tx(lang,"תיאום לפני הטיול · לא משימה","Pre-trip coordination · not a mission"):labels[item.type]||item.type}</small>
                <b>{item.title}</b>
                <span>{missionPresentation.missionSummary(item,lang)||s.noInstructionYet}</span>
              </button>

              {index < flow.length - 1 && (
                <div className="connector">→</div>
              )}
            </div>
          ))}
        </div>

        {atom && (
          <div className="inspector" ref={inspectorRef}>
            <label>{s.title}</label>
            <input
              ref={titleInputRef}
              value={atom.title || ""}
              onChange={(e) => patch({ title: e.target.value })}
            />

            <label>{s.instruction}</label>
            <textarea
              value={atom.text || ""}
              onChange={(e) => patch({ text: e.target.value })}
            />

            <div className="fieldRow">
              <div>
                <label>{s.dayLabel}</label>
                <input
                  type="number" min="1"
                  value={atom.day || ""}
                  placeholder={s.dayPlaceholder}
                  onChange={(e) => patch({ day: e.target.value ? Number(e.target.value) : null })}
                />
              </div>
              <div>
                <label>{s.dateLabel}</label>
                <input
                  type="date"
                  value={atom.date || ""}
                  onChange={(e) => patch({ date: e.target.value || null })}
                />
              </div>
            </div>
            {(multiDayTrip || atom.hotel) && <>
            <label>{s.hotelLabel}</label>
            <input
              value={atom.hotel || ""}
              placeholder={s.hotelPlaceholder}
              onChange={(e) => patch({ hotel: e.target.value, hotelAuto: false })}
            />
            </>}

            {atom.type === "puzzle" && (
              <>
                <label>{s.puzzleAnswer}</label>
                <input
                  value={atom.answer || ""}
                  placeholder={s.puzzleAnswerPlaceholder}
                  onChange={(e) => patch({ answer: e.target.value })}
                />
              </>
            )}

            {["quiz","puzzle","note"].includes(atom.type) && <div className="answerModeEditor"><label>{experience.lang==="he"?"אופן המענה":"Answer mode"}</label><select value={atom.type==="note"||atom.responseMode==="open"?"open":"graded"} onChange={e=>patch(e.target.value==="open"?{type:"note",responseMode:"open",answer:"",options:[]}:{type:"puzzle",responseMode:"graded",answer:""})}><option value="open">{experience.lang==="he"?"שאלה פתוחה — כל תשובה אישית מתקבלת":"Open question — any personal answer"}</option><option value="graded">{experience.lang==="he"?"חידה — תשובה נכונה מוגדרת":"Riddle — a specific correct answer"}</option></select>{missionAnswers.normalizeMission(atom).type!==atom.type&&<p role="status">{experience.lang==="he"?"השאלה מזוהה כשאלה פתוחה ותוצג כך למשתתפים. אפשר לשמור זאת באמצעות הבחירה למעלה.":"This question is treated as open for participants. Use the selector to save that mode."}</p>}{missionAnswers.normalizeMission(atom).needsAnswerReview&&<p role="status">{experience.lang==="he"?"יש להשלים אפשרויות מילוליות ותשובה נכונה. עד אז לא תוצג בחירה באותיות.":"Add meaningful choices and a correct answer. Letter-only choices will not be shown."}</p>}</div>}

            {atom.type === "quiz" && (
              <div className="quizEditor">
                <label>{s.quizOptionsLabel}</label>
                {(atom.options || []).map((opt, i) => (
                  <div className="quizOptionRow" key={i}>
                    <input
                      type="radio"
                      name="quizCorrectOption"
                      checked={!!opt && atom.answer === opt}
                      onChange={() => setQuizCorrect(i)}
                    />
                    <input
                      value={opt}
                      placeholder={s.quizOptionPlaceholder}
                      onChange={(e) => updateQuizOption(i, e.target.value)}
                    />
                    <button type="button" className="danger" onClick={() => removeQuizOption(i)}>✕</button>
                  </div>
                ))}
                <button type="button" onClick={addQuizOption}>+ {s.quizAddOption}</button>
                {!atom.answer && <p className="quizNoCorrect">⚠ {s.quizPickCorrect}</p>}
              </div>
            )}

            {atom.type === "branch" && (
              <div className="branchEditor">
                <label className="organizerDecidesCheck">
                  <input
                    type="checkbox"
                    checked={!!atom.organizerDecides}
                    onChange={(e) => patch({ organizerDecides: e.target.checked })}
                  />
                  {s.organizerDecidesLabel}
                </label>
                {atom.organizerDecides && <p className="organizerDecidesHint">{s.organizerDecidesHint}</p>}
                <label>{s.branchOptionsLabel}</label>
                {(atom.options || []).map((o) => (
                  <div className="branchOptionRow" key={o.id}>
                    <input
                      value={o.label || ""}
                      placeholder={s.branchOptionPlaceholder}
                      onChange={(e) => updateBranchOption(o.id, { label: e.target.value })}
                    />
                    <select
                      value={o.next || ""}
                      onChange={(e) => updateBranchOption(o.id, { next: e.target.value })}
                    >
                      <option value="">{s.branchEndJourney}</option>
                      {flow.filter((m) => m.id !== atom.id).map((m) => (
                        <option key={m.id} value={m.id}>{m.title || m.type}</option>
                      ))}
                    </select>
                    <button type="button" className="danger" onClick={() => removeBranchOption(o.id)}>✕</button>
                  </div>
                ))}
                <button type="button" onClick={addBranchOption}>+ {s.branchAddOption}</button>
              </div>
            )}

            {atom.type === "story" && Array.isArray(atom.options) && atom.options.length > 0 && (
              <div className="linkOptionsEditor">
                <label>{tx(lang,"אפשרויות (שם, סיבה וקישור)","Options (name, reason & link)")}</label>
                <p className="linkOptionsHint">{tx(lang,"אפשר לערוך את השמות, ההמלצות והקישורים האלה בכל שלב — גם אחרי הפרסום.","You can edit these names, recommendations and links at any time — including after publishing.")}</p>
                {atom.options.map((o) => (
                  <div className="linkOptionRow" key={o.id}>
                    <input
                      value={o.name || ""}
                      placeholder={tx(lang,"שם","Name")}
                      onChange={(e) => updateLinkOption(o.id, { name: e.target.value })}
                    />
                    <input
                      value={o.why || ""}
                      placeholder={tx(lang,"למה זה מתאים","Why it fits")}
                      onChange={(e) => updateLinkOption(o.id, { why: e.target.value })}
                    />
                    <input
                      dir="ltr"
                      value={o.url || ""}
                      placeholder={tx(lang,"קישור","Link URL")}
                      onChange={(e) => updateLinkOption(o.id, { url: e.target.value })}
                    />
                    <button type="button" className="danger" onClick={() => removeLinkOption(o.id)}>✕</button>
                  </div>
                ))}
                <button type="button" onClick={addLinkOption}>+ {tx(lang,"הוספת אפשרות","Add option")}</button>
              </div>
            )}

            {atom.type === "map" && (()=>{
              const hasGps = Number.isFinite(atom.lat) && Number.isFinite(atom.lng);
              return <>
              <div className="gpsCheckpoint">
                <label>{s.gpsCheckpoint}</label>
                {hasGps ? (
                  <p className="gpsStatus">
                    {s.gpsSetAt} {atom.lat.toFixed(5)}, {atom.lng.toFixed(5)}
                  </p>
                ) : (
                  <p className="gpsStatus">{s.gpsNotSet}</p>
                )}
                <div className="fieldRow">
                  <div>
                    <label>{s.addressLabel}</label>
                    <input
                      value={addressInput}
                      placeholder={s.addressPlaceholder}
                      onChange={(e) => setAddressInput(e.target.value)}
                      onKeyDown={(e) => e.key === "Enter" && findByAddress()}
                    />
                  </div>
                  <div>
                    <button type="button" disabled={geocoding || !addressInput.trim()} onClick={findByAddress}>
                      {geocoding ? s.locating : s.findByAddress}
                    </button>
                  </div>
                </div>
                {geocodeError && <p className="quizNoCorrect">⚠ {geocodeError}</p>}
                <div className="fieldRow">
                  <div>
                    <button type="button" disabled={locating} onClick={setCheckpointHere}>
                      {locating ? s.locating : s.useMyLocation}
                    </button>
                  </div>
                  <div>
                    <label>{s.radius}</label>
                    <input
                      type="number"
                      value={atom.radius || 150}
                      onChange={(e) => patch({ radius: Number(e.target.value) })}
                    />
                  </div>
                </div>
              </div>

              <div className="qrCheckpoint">
                <label>{s.qrCheckpoint}</label>
                {!hasGps && <p className="gpsStatus">{s.qrNeedsGpsFirst}</p>}
                <div className="fieldRow">
                  <div>
                    <button type="button" disabled={!hasGps} onClick={generateQr}>{s.generateQr}</button>
                  </div>
                </div>
                {hasGps && atom.qrCode && qrImgUrl && (
                  <>
                    <p className="gpsStatus">{s.qrNavHint}</p>
                    <div className="qrPreviewWrap">
                      <img className="qrPreview" src={qrImgUrl} alt="QR code" />
                      <a href={qrImgUrl} download={`morivo-checkpoint-${atom.id}.png`}>{s.downloadQr}</a>
                    </div>
                  </>
                )}
              </div>
              </>;
            })()}

            <label className="organizerDecidesCheck">
              <input
                type="checkbox"
                checked={!!atom.stamp}
                onChange={(e) => patch({ stamp: e.target.checked })}
              />
              {s.stampMissionLabel}
            </label>
            <p className="organizerDecidesHint">{s.stampMissionHint}</p>

            {familyPuzzle?.url && !coordination.isCoordinationMission(atom) && (
              <>
                <label>{s.puzzlePieceLabel}</label>
                <input
                  type="number"
                  min="1"
                  max={familyPuzzle.totalPieces || 8}
                  value={atom.puzzlePiece || ""}
                  placeholder={s.puzzlePiecePlaceholder}
                  onChange={(e) => {
                    const v = e.target.value.trim();
                    patch({ puzzlePiece: v === "" ? null : Math.max(1, Math.min(familyPuzzle.totalPieces || 8, Number(v) || 1)) });
                  }}
                />
              </>
            )}

            <label>{s.reward}</label>
            <input
              value={atom.reward || ""}
              onChange={(e) => patch({ reward: e.target.value })}
            />

            <label>{s.points}</label>
            <input
              type="number"
              min="0"
              max="500"
              value={atom.points || 100}
              onChange={(e) => patch({ points: Math.max(0, Math.min(500, Number(e.target.value) || 0)) })}
            />

            <div className="actions">
              <button onClick={() => move(-1)}>↑ {s.move}</button>
              <button onClick={() => move(1)}>↓ {s.move}</button>
              <button onClick={duplicate}>{s.duplicate}</button>
              <button onClick={remove}>{s.delete}</button>
            </div>
          </div>
        )}

        {(() => {
          const needsPayment = !!paymentInfo && experience.status !== "live" && !experience.paid;
          const waitingOnWebhook = justReturnedFromPayment && experience.status !== "live" && !experience.paid;
          const busy = publishing || paying;
          return <>
            {(needsPayment || waitingOnWebhook) && <p className="contextHint">
              {waitingOnWebhook ? s.confirmingPayment : s.paymentRequiredFor(paymentInfo.participants)}
            </p>}
            {payError && <p className="guidanceError" role="alert">⚠ {payError}</p>}
            <div className="actions studioPublishBar">
              <button onClick={() => setView("dashboard")}>{s.dashboardBtn}</button>
              <button onClick={() => setView("runtime")}>{s.runtimeBtn}</button>
              <button id="publish-experience" className="primary" disabled={busy||saving||saveError||!flow.length||waitingOnWebhook} onClick={()=>{
                if (experience.status==="live"&&experience.joinCode) { setView("runtime"); return; }
                if (locked) { document.getElementById("sample-upgrade")?.scrollIntoView({ behavior: "smooth", block: "start" }); return; }
                if (needsPayment) { payAndContinue(); return; }
                publish();
              }}>
                {waitingOnWebhook ? s.waitingConfirmation
                  : paying ? s.openingCheckout
                  : publishing ? s.publishing
                  : experience.status==="live"&&experience.joinCode ? (tx(lang,"שיתוף וניהול החוויה","Share & manage experience"))
                  : locked ? tx(lang,"🔒 פרסום אחרי השדרוג","🔒 Publish after upgrading")
                  : needsPayment ? s.payAndPublish
                  : s.publish}
              </button>
            </div>
            <p className="contextHint">{saving?(tx(lang,"ממתינים לסיום השמירה לפני הפרסום.","Wait for changes to save before publishing.")):saveError?(tx(lang,"השמירה נכשלה. תקנו או שמרו שוב לפני הפרסום.","Saving failed. Save your changes successfully before publishing.")):!flow.length?(tx(lang,"הוסיפו לפחות משימה אחת כדי לפרסם.","Add at least one mission to publish.")):experience.status==="live"?(tx(lang,"החוויה פעילה. השינויים נשמרים ומתעדכנים אצל המשתתפים מיד.","This experience is live. Saved changes update for participants immediately.")):tx(lang,"הפרסום ייצור קישור וקוד הצטרפות. אפשר להמשיך לערוך גם אחרי הפרסום.","Publishing creates a join link and code. You can keep editing after publishing.")}</p>
          </>;
        })()}
      </div>

      <div className="panel studioPreviewPanel">
        <p className="contextHint">{tx(lang,"תצוגה מקדימה בלבד — כך ייראה תוכן התחנה. כדי להשתתף בפועל, פתחו את קישור ההצטרפות אחרי הפרסום.","Preview only — this shows the stop's content. To participate, open the join link after publishing.")}</p>
        <div className="previewHeader"><div><div className="tag">{s.liveParticipantPreview}</div><span>LIVE EXPERIENCE</span></div><i></i></div>

        {atom ? (
          <div className="phone">
            <h3>{atom.title}</h3>
            <p>{atom.text ? <LinkifiedText text={atom.text} destination={atom.destination} /> : s.instructionPlaceholder}</p>

            {atom.type === "branch" ? (
              <div className="branchChoices">
                {(atom.options || []).map((o) => (
                  <button key={o.id} type="button" className="branchChoiceBtn" disabled>
                    {o.label || s.branchOptionPlaceholder}
                  </button>
                ))}
              </div>
            ) : (
              <>
                {atom.type === "quiz" && (
                  <div className="choiceGrid">
                    {(atom.options && atom.options.length ? atom.options : [s.quizOptionPlaceholder]).map((opt, i) => (
                      <button key={i} type="button" className={opt && atom.answer === opt ? "selected" : ""} disabled>
                        {opt || s.quizOptionPlaceholder}
                      </button>
                    ))}
                  </div>
                )}

                <div className="mission">
                  {atom.reward
                    ? `${s.rewardPrefix} ${atom.reward}`
                    : `${atom.points || 100} ${s.pointsSuffix}`}
                </div>

                <button className="primary" disabled>{s.completeMission}</button>
              </>
            )}
          </div>
        ) : (
          <div className="emptyBuilder">
            <b>{s.noMissionSelected}</b>
            <span>{s.addMissionToSee}</span>
          </div>
        )}
      </div>
    </section>
  );
}
