import { solve } from "./solver.mjs";
onmessage = ({ data }) => {
  try {
    postMessage(solve(...data));
  } catch {
    postMessage(null);
  }
};
