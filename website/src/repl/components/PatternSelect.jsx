// type Props = {
//   containerRef:  React.MutableRefObject<HTMLElement | null>,
//   editorRef:  React.MutableRefObject<HTMLElement | null>,
//   init: () => void
// }
import { useMemo } from 'react';
import cx from '@src/cx.mjs';
import {
  exportProjects,
  importProjects,
  projectFilterName,
  useActiveProject,
  useViewingProjectData,
  userProject
} from '../../user_project_utils.mjs';

import { PatternLabel } from './panel/ProjectsTab';


function PatternTab({ pattern, isSelected, onClick }) {
  return (
    <>
      <a
        onClick={onClick}
        className={cx(
          'h-10 px-4 text-sm border-t-2 border-t-transparent text-foreground cursor-pointer hover:opacity-50 flex items-center space-x-1 border-b-2',
          isSelected ? 'border-foreground' : 'border-transparent',
        )}
      >
        <PatternLabel pattern={pattern} includeAuthor={false}/>
      </a>
    </>
  );
}

export function PatternSelect({ context }) {
  //const { isPanelOpen, activeFooter: tab } = useSettings();
  const { handleUpdate, saveChanges, handleCompile } = context;
  const activeProject = useActiveProject();
  let activeProjectData = userProject.getProjectData(activeProject);
  if (!activeProjectData?.patterns) { return null; }
  return (
    <div className="px-2 w-full flex select-none max-w-full h-10 max-h-10 min-h-10 overflow-auto items-center">
      {Object.keys(activeProjectData.patterns).filter(key => (key != "compiled")).map((key) => {
        //const val = tabNames[key];
        return <PatternTab key={key} isSelected={key === activeProjectData?.activePattern?.id} pattern={activeProjectData?.patterns[key]} onClick={() => {
          saveChanges();
          const { data } = userProject.setActivePattern(activeProject, key);
          handleUpdate(data);
        }} />;
      })}
      <PatternTab key={"add"} isSelected={false} pattern={{code: '// @title [+]'}} onClick={() => {
        saveChanges();
        const { data } = userProject.addPattern(activeProject);
        handleUpdate(data);
      }} />
      {/* Button always at the far right */}
      <div className="ml-auto">
        <PatternTab key={"compiled"} isSelected={activeProjectData?.activePattern?.id == "compiled"} pattern={{code: '// @title [compiled code]'}} onClick={() => {
          activeProjectData = saveChanges().data;
          const { data } = handleCompile(activeProjectData.activePattern.code, activeProjectData)
          handleUpdate(data);
        }} />
      </div>
    </div>
  );
}
