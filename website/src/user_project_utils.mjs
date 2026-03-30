import { atom, computed } from 'nanostores';
import { useStore } from '@nanostores/react';
import { logger } from '@strudel/core';
import { nanoid } from 'nanoid';
import { settingsMap } from './settings.mjs';
import { confirmDialog, parseJSON, supabase } from './repl/util.mjs';
import { getViewingPatternData, userPattern } from './user_pattern_utils.mjs';

export let $publicProjects = atom([]);
export let $featuredProjects = atom([]);

const projectQueryLimit = 20;
export const projectFilterName = {
  public: 'latest',
  featured: 'featured',
  user: 'user',
  // stock: 'stock examples',
};

const sessionAtom = (name, initial = undefined) => {
  const storage = typeof sessionStorage !== 'undefined' ? sessionStorage : {};
  const store = atom(typeof storage[name] !== 'undefined' ? storage[name] : initial);
  store.listen((newValue) => {
    if (typeof newValue === 'undefined') {
      delete storage[name];
    } else {
      storage[name] = newValue;
    }
  });
  return store;
};

export let $viewingProjectData = sessionAtom('viewingProjectData', {
  id: '',
  code: '',
  collection: projectFilterName.user,
  created_at: Date.now(),
});

const $viewingProjects = computed($viewingProjectData, (state) => parseJSON(state));
export const useViewingProjectData = () => useStore($viewingProjects);
export const getViewingProjectData = () => $viewingProjects.get();

export const setViewingProjectData = (data) => {
  $viewingProjectData.set(JSON.stringify(data));
};

function parsePageNum(page) {
  return isNaN(page) ? 0 : page;
}


// reason: https://codeberg.org/uzu/strudel/issues/857
const $activeProject = sessionAtom('activeProject', '');

export function setActiveProject(key) {
  $activeProject.set(key);
}
export function getActiveProject() {
  return $activeProject.get();
}
export function useActiveProject() {
  return useStore($activeProject);
}

export const setLatestCode = (code) => {
  settingsMap.setKey('latestCode', code)
};

export const defaultCode = '';
export const userProject = {
  collection: projectFilterName.user,
  getAll() {
    const projects = parseJSON(settingsMap.get().userProjects);
    return projects ?? {};
  },
  getProjectData(id) {
    const userProjects = this.getAll();
    return userProjects[id];
  },
  exists(id) {
    return this.getProjectData(id) != null;
  },
  isValidID(id) {
    return id != null && id.length > 0;
  },

  create() {
    const newID = createProjectID();
    const defaultPattern = userPattern.create();
    const data = { activePattern: defaultPattern.data, patterns: {[defaultPattern.id]: defaultPattern.data}, created_at: Date.now(), id: newID, collection: this.collection };
    return { id: newID, data };
  },
  createAndAddToDB() {
    const newProject = this.create();
    return this.update(newProject.id, newProject.data);
  },

  update(id, data) {
    if(!id) return null;
    const userProjects = this.getAll();
    data = { ...data, id, collection: this.collection };
    setUserProjects({ ...userProjects, [id]: data });
    return { id, data };
  },
  duplicate(data) {
    const newProject = this.create().data;
    newProject.patterns = {};
    Object.values(data.patterns).forEach((pat) => {
      let {id: dupID, data: duplicatedPat} = userPattern.duplicate(pat);
      if(pat.id == "compiled"){
        dupID = "compiled";
        duplicatedPat.id = dupID;
      }
      newProject.patterns[dupID] = duplicatedPat;
      if (pat.id == data.activePattern.id) { newProject.activePattern = newProject.patterns[dupID]; }
    })
    return this.update(newProject.id, { ...newProject });
  },
  clearAll() {
    confirmDialog(`This will delete all your projects. Are you really sure?`).then((r) => {
      if (r == false) {
        return;
      }
      const viewingProjectData = getViewingProjectData();
      setUserProjects({});

      if (viewingProjectData.collection !== this.collection) {
        return { id: viewingProjectData.id, data: viewingProjectData };
      }
      setActiveProject(null);
      return this.create();
    });
  },
  delete(id) {
    const userProjects = this.getAll();
    delete userProjects[id];
    if (getActiveProject() === id) {
      setActiveProject(null);
    }
    setUserProjects(userProjects);
    const viewingProjectData = getViewingProjectData();
    const viewingID = viewingProjectData?.id;
    if (viewingID === id) {
      return { id: null, data: { code: defaultCode } };
    }
    return { id: viewingID, data: userProjects[viewingID] };
  },

  addPattern(id, setActive=true) {
    const project = this.getProjectData(id);
    const newPattern = userPattern.create().data;
    const newActivePattern = !setActive ? project.activePattern : newPattern;
    const data = { ...project, patterns: {...project.patterns, [newPattern.id]: newPattern}, activePattern: newActivePattern };
    return this.update(id, data);
  },

  deletePattern(projectID, patternID) {
    const project = this.getProjectData(projectID);
    delete project.patterns[patternID];
    if(Object.entries(project.patterns).length != 0) { project.activePattern = Object.values(project.patterns)[0]; }
    else { return this.delete(projectID); }
    return this.update(projectID, project);
  },

  setActivePattern(projectID, patternID) {
    const project = this.getProjectData(projectID);
    project.activePattern = project.patterns[patternID];
    return this.update(projectID, project)
  },

};

function setUserProjects(obj) {
  return settingsMap.setKey('userProjects', JSON.stringify(obj));
}

export const createProjectID = () => {
  return nanoid(12);
};

export async function importProjects(fileList) {
  const files = Array.from(fileList);
  await Promise.all(
    files.map(async (file, i) => {
      const content = await file.text();
      if (file.type === 'application/json') {
        const userProjects = userProject.getAll();
        setUserProjects({ ...userProjects, ...parseJSON(content) });
      } else if (['text/x-markdown', 'text/plain'].includes(file.type)) {
        const id = file.name.replace(/\.[^/.]+$/, '');
        userProject.update(id, { code: content });
      }
    }),
  );
  logger(`import done!`);
}

export async function exportProjects() {
  const userProjects = userProject.getAll();
  const blob = new Blob([JSON.stringify(userProjects)], { type: 'application/json' });
  const downloadLink = document.createElement('a');
  const prefix = window.location.hostname.split('.').join('_');
  downloadLink.href = window.URL.createObjectURL(blob);
  const date = new Date().toISOString().split('T')[0];
  downloadLink.download = `${prefix}_projects_${date}.json`;
  document.body.appendChild(downloadLink);
  downloadLink.click();
  document.body.removeChild(downloadLink);
}
