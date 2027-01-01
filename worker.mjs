import { solve } from "./solver.mjs?v=4";
onmessage = ({ data }) => {
  try {
    postMessage(solve(...data));
  } catch {
    postMessage(null);
  }
};
