import {getInputProps} from "remotion";
import {validateRailSkills} from "./rail-skills.mjs";
export function skillFor(id:number,originalShot:number){
 // No change to any upstream render unless the caller supplies the explicitly generated extension.
 const p=(getInputProps() as any)?.railSkills;
 if(!p||p.shot!=="george"||id!==originalShot)return null;
 return validateRailSkills(p);
}

export const mineProfile = () => {const p=(getInputProps() as any).railSkills;return p?.shot==="mine-sift"?p:null;};
