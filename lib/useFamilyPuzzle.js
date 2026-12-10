"use client";
import {puzzleCompletedIds,puzzleImage} from "./familyPuzzle";
import {useEffect,useState} from "react";
import {subscribeFamilyBook,subscribeAllProgress} from "./morivoData";
import {firebaseConfigured} from "./firebase";
export function useFamilyPuzzle(experience,familyId,individualProgress={}){
 const [book,setBook]=useState(null),[rows,setRows]=useState([]);
 useEffect(()=>{setBook(null);setRows([]);if(!firebaseConfigured||!experience.id||!familyId)return;const a=subscribeFamilyBook(experience.id,familyId,b=>setBook({...b,_familyId:familyId})),c=subscribeAllProgress(experience.id,p=>setRows(p),familyId);return()=>{a();c()}},[experience.id,familyId]);
 // rawPuzzle: what the organizer uploaded; puzzle: the picture to show (puzzleImage).
 const rawPuzzle=experience.families?.length?(book?._familyId===familyId?book.familyPuzzle:null):experience.familyPuzzle;
 return {rawPuzzle,puzzle:puzzleImage(rawPuzzle,experience),completedIds:puzzleCompletedIds(experience.flow||[],familyId?rows.filter(r=>r.familyId===familyId):[individualProgress])};
}

// Which families already have a puzzle photo: {familyId: true|false}, live. For the family picker
// above the puzzle in Studio, so the organizer sees at a glance whose puzzle is still missing.
export function useFamilyPuzzleStatus(experience){
 const [status,setStatus]=useState({});
 const ids=(experience.families||[]).map(f=>f.id).join(",");
 useEffect(()=>{
  setStatus({});
  if(!firebaseConfigured||!experience.id||!ids)return;
  let unsubs=[];
  try{unsubs=ids.split(",").map(fid=>subscribeFamilyBook(experience.id,fid,b=>setStatus(s=>({...s,[fid]:!!b?.familyPuzzle?.url}))))}catch{}
  return()=>unsubs.forEach(u=>{try{u()}catch{}});
 },[experience.id,ids]);
 return status;
}
