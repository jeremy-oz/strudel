/*
Repl.jsx - <short description TODO>
Copyright (C) 2022 Strudel contributors - see <https://codeberg.org/uzu/strudel/src/branch/main/repl/src/App.js>
This program is free software: you can redistribute it and/or modify it under the terms of the GNU Affero General Public License as published by the Free Software Foundation, either version 3 of the License, or (at your option) any later version. This program is distributed in the hope that it will be useful, but WITHOUT ANY WARRANTY; without even the implied warranty of MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.  See the GNU Affero General Public License for more details. You should have received a copy of the GNU Affero General Public License along with this program.  If not, see <https://www.gnu.org/licenses/>.
*/

import { getPerformanceTimeSeconds, logger, project2hash, silence } from '@strudel/core';
import { getDrawContext } from '@strudel/draw';
import { transpiler, evaluate } from '@strudel/transpiler';
import {
  getAudioContextCurrentTime,
  renderPatternAudio,
  webaudioOutput,
  resetGlobalEffects,
  resetLoadedSounds,
  initAudioOnFirstClick,
  resetDefaults,
  initAudio,
} from '@strudel/webaudio';
import { setVersionDefaultsFrom } from './util.mjs';
import { StrudelMirror, defaultSettings } from '@strudel/codemirror';
import { clearHydra } from '@strudel/hydra';
import { useCallback, useEffect, useRef, useState } from 'react';
import { parseBoolean, settingsMap, useSettings } from '../settings.mjs';

import {
  setActiveProject,
  setLatestCode,
  createProjectID,
  userProject,
  getViewingProjectData,
  setViewingProjectData,
} from '../user_project_utils.mjs';

import { superdirtOutput } from '@strudel/osc/superdirtoutput';
import { audioEngineTargets } from '../settings.mjs';
import { useStore } from '@nanostores/react';
import { prebake } from './prebake.mjs';
import { getRandomProject, initCode, loadModules, shareCode } from './util.mjs';
import './Repl.css';
import { setInterval, clearInterval } from 'worker-timers';
import { getMetadata } from '../metadata_parser';
import { debugAudiograph } from './audiograph';
import { getViewingPatternData } from '@src/user_pattern_utils.mjs';
import { handleImports } from './importHandler';

const { latestCode, maxPolyphony, audioDeviceName, multiChannelOrbits } = settingsMap.get();
let modulesLoading, presets, drawContext, clearCanvas, audioReady;

if (typeof window !== 'undefined') {
  audioReady = initAudioOnFirstClick({
    maxPolyphony,
    audioDeviceName,
    multiChannelOrbits: parseBoolean(multiChannelOrbits),
  });
  modulesLoading = loadModules();
  presets = prebake();
  drawContext = getDrawContext();
  clearCanvas = () => drawContext.clearRect(0, 0, drawContext.canvas.height, drawContext.canvas.width);
}

async function getModule(name) {
  if (!modulesLoading) {
    return;
  }
  const modules = await modulesLoading;
  return modules.find((m) => m.packageName === name);
}

const initialCode = `// LOADING`;

export function useReplContext() {
  const { isSyncEnabled, audioEngineTarget, prebakeScript, includePrebakeScriptInShare } = useSettings();
  const shouldUseWebaudio = audioEngineTarget !== audioEngineTargets.osc;
  const defaultOutput = shouldUseWebaudio ? webaudioOutput : superdirtOutput;
  const getTime = shouldUseWebaudio ? getAudioContextCurrentTime : getPerformanceTimeSeconds;
  const init = useCallback(() => {
    setActiveProject(getViewingProjectData().id);
    const drawTime = [-2, 2];
    const drawContext = getDrawContext();
    const editor = new StrudelMirror({
      sync: isSyncEnabled,
      defaultOutput,
      getTime,
      setInterval,
      clearInterval,
      transpiler,
      autodraw: false,
      root: containerRef.current,
      initialCode,
      pattern: silence,
      drawTime,
      drawContext,
      prebake: async () => {
        await Promise.all([modulesLoading, presets]);
        if (prebakeScript) {
          return evaluate(prebakeScript, { addReturn: false });
        }
      },
      onUpdateState: (state) => {
        setReplState({ ...state });
      },
      onToggle: (playing) => {
        if (!playing) {
          clearHydra();
        }
      },
      beforeEval: () => audioReady,
      afterEval: (all) => {
        const { code } = all;
        //post to iframe parent (like Udels) if it exists...
        window.parent?.postMessage(code);

        // Get the full buffer content from the editor instead of just the evaluated block
        const fullBufferCode = editorRef.current?.code || code;
        setLatestCode(fullBufferCode);

        setDocumentTitle(fullBufferCode);
        const viewingProjectData = getViewingProjectData();
        setVersionDefaultsFrom(fullBufferCode);
        const { activePattern } = viewingProjectData;
        const updatedPatternData = { ...activePattern, code: fullBufferCode };
        let id = viewingProjectData.id;
        const isExampleProject = viewingProjectData.collection !== userProject.collection;

        if (isExampleProject) {
          const codeHasChanged = fullBufferCode !== viewingProjectData.code;
          if (codeHasChanged) {
            // fork example
            const { data: emptyProject } = userProject.createAndAddToDB();
            updatedPatternData.id = emptyProject.activePattern.id;
            emptyProject.activePattern = updatedPatternData;
            emptyProject.patterns = { [updatedPatternData.id]: updatedPatternData };
            const { data: forkedProject } = userProject.update(emptyProject.id, emptyProject);
            id = forkedProject.id;
            setViewingProjectData(forkedProject);
          }
        } else {
          id = userProject.isValidID(id) ? id : createProjectID();
          const updatedProjectData = {...viewingProjectData, activePattern: updatedPatternData, patterns: {...viewingProjectData.patterns, [updatedPatternData.id]: updatedPatternData}};
          viewingProjectData.activePattern = updatedPatternData;
          viewingProjectData.patterns[activePattern.id] = updatedPatternData;
          setViewingProjectData(userProject.update(id, updatedProjectData).data);
        }

        try {
          window.location.hash = '#' + project2hash(viewingProjectData);
        } catch (e) {
          console.warn('[useReplContext] Failed to update hash:', e.message);
        }
        setActiveProject(id);
      },
      bgFill: false,
    });
    window.strudelMirror = editor;
    window.debugAudiograph = debugAudiograph;

    // init settings
    initCode().then(async (decoded) => {
      let project, msg;
      /*const activeProjectData = getViewingProjectData();
      if(activeProjectData?.activePattern){
        code = activeProjectData.activePattern.code;
        msg = `I have loaded the code from the URL.`;
      }*/
      if (decoded) {
        project = decoded;
        msg = `I have loaded the code from the URL.`;
      } /*else if (latestCode) { // TODO: convert to latestProject
        //code = latestCode;
        msg = `Your last session has been loaded!`;
      } */
     else {
        /* const { code: randomTune, name } = await getRandomTune();
        code = randomTune; */
        //code = '$: s("[bd <hh oh>]*2").bank("tr909").dec(.4)';
        project = userProject.createAndAddToDB().data;
        msg = `Default code has been loaded`;
      }
      if(!userProject.exists(project.id)){
        project = userProject.duplicate(project).data;
      }
      setViewingProjectData(project);
      setActiveProject(project.id);
      editor.setCode(project.activePattern.code);
      setDocumentTitle(project.activePattern.code);

      logger(`Welcome to Strudel! ${msg} Press play or hit ctrl+enter to run it!`, 'highlight');
    });
    editor.evaluate = async (autostart) => { 
      saveChanges();
      const activeProjectData = getViewingProjectData()
      const { builtCode, data } = handleCompile(editor.code, activeProjectData);
      editor.setCode(builtCode);
      handleUpdate(data);
      editor.flash();
      editor.repl.evaluate(builtCode, autostart); 
    }
    editorRef.current = editor;
  }, []);

  const [replState, setReplState] = useState({});
  const { started, isDirty, error, activeCode, pending } = replState;
  const editorRef = useRef();
  const containerRef = useRef();

  // this can be simplified once SettingsTab has been refactored to change codemirrorSettings directly!
  // this will be the case when the main repl is being replaced
  const _settings = useStore(settingsMap, { keys: Object.keys(defaultSettings) });
  useEffect(() => {
    let editorSettings = {};
    Object.keys(defaultSettings).forEach((key) => {
      // Don't use hasOwnProperty - nanostore uses proxies so values may not be own properties
      editorSettings[key] = _settings[key];
    });
    editorRef.current?.updateSettings(editorSettings);
  }, [_settings]);

  //
  // UI Actions
  //

  const setDocumentTitle = (code) => {
    const meta = getMetadata(code);
    document.title = (meta.title ? `${meta.title} - ` : '') + 'Strudel REPL';
  };

  const handleTogglePlay = async () => {
    editorRef.current?.toggle();
  };

  const resetEditor = async () => {
    (await getModule('@strudel/tonal'))?.resetVoicings();
    resetDefaults();
    resetGlobalEffects();
    clearCanvas();
    clearHydra();
    resetLoadedSounds();
    editorRef.current.repl.setCps(0.5);
    await prebake(); // declare default samples
  };

  const handleCompile = (code, activeProjectData) => {
    let builtCode = handleImports(code, activeProjectData);
    if (builtCode == code){ 
      const { data } = userProject.update(activeProjectData.id, activeProjectData);
      return { builtCode, data }; 
    }
    if (!builtCode.startsWith('// @title [compiled code]\n')) {
      builtCode = '// @title [compiled code]\n' + builtCode;
    }

    activeProjectData.patterns["compiled"] = { ...activeProjectData.activePattern , id: "compiled"};
    activeProjectData.patterns["compiled"].code = builtCode;

    userProject.update(activeProjectData.id, activeProjectData);
    const { data } = userProject.setActivePattern(activeProjectData.id, "compiled");

    return { builtCode, data };
  }
  const saveChanges = () => {
    let project = getViewingProjectData();
    if(project?.activePattern) {
      project.activePattern.code = context.editorRef.current.code;
      project.patterns[project.activePattern.id] = project.activePattern;
    }
    return userProject.update(project.id, project);
  }

  const handleUpdate = async (projectData, reset = false) => {
    setViewingProjectData(projectData);
    if(projectData?.activePattern) {
      editorRef.current.setCode(projectData.activePattern.code);
      settingsMap.setKey("isReadOnly", projectData.activePattern.id == "compiled");
    }
    else editorRef.current.setCode("");
    if (reset) {
      await resetEditor();
      handleEvaluate();
    }
  };

  const handleEvaluate = () => {
    if(editorRef.current.code) editorRef.current.evaluate();
  };

  const handleExport = async (begin, end, sampleRate, maxPolyphony, multiChannelOrbits, downloadName = undefined) => {
    await editorRef.current.evaluate(false);
    editorRef.current.repl.scheduler.stop();
    await renderPatternAudio(
      editorRef.current.repl.state.pattern,
      editorRef.current.repl.scheduler.cps,
      begin,
      end,
      sampleRate,
      maxPolyphony,
      multiChannelOrbits,
      downloadName,
    ).finally(async () => {
      const { latestCode, maxPolyphony, audioDeviceName, multiChannelOrbits } = settingsMap.get();
      await initAudio({
        latestCode,
        maxPolyphony,
        audioDeviceName,
        multiChannelOrbits,
      });
      editorRef.current.repl.scheduler.stop();
    });
  };
  const handleShuffle = async () => {
    const projectData = await getRandomProject();
    const code = projectData.activePattern.code;
    logger(`[repl] ✨ loading random tune "${projectData.id}"`);
    setActiveProject(projectData.id);
    setViewingProjectData(projectData);
    await resetEditor();
    editorRef.current.setCode(code);
    editorRef.current.repl.evaluate(code);
  };

  const handleShare = async () => {
    let code = replState.code;
    if (includePrebakeScriptInShare) {
      code = prebakeScript + '\n' + code;
    }
    shareCode(code);
  };
  const context = {
    started,
    pending,
    isDirty,
    activeCode,
    saveChanges,
    handleTogglePlay,
    handleUpdate,
    handleShuffle,
    handleShare,
    handleEvaluate,
    handleExport,
    handleCompile,
    init,
    error,
    editorRef,
    containerRef,
  };
  return context;
}
