import path from "path";
import os from "os";

export function getEnvxHome() {
  return process.env.ENVX_HOME
    ? path.resolve(process.env.ENVX_HOME)
    : path.join(os.homedir(), ".envx");
}

export function projectEnvPath(project, env) {
  return path.join(getEnvxHome(), project, `${env}.env`);
}
