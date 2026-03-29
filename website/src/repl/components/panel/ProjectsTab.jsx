import {
  exportProjects,
  importProjects,
  projectFilterName,
  setActiveProject,
  useActiveProject,
  useViewingProjectData,
  userProject,
} from '../../../user_project_utils.mjs';

import { useMemo, useRef } from 'react';
import { getMetadata, getProjectMetadata } from '../../../metadata_parser.js';
import { useExamplePatterns } from '../../useExamplePatterns.jsx';
import { parseJSON, isUdels } from '../../util.mjs';
import { useSettings } from '../../../settings.mjs';
import { ActionButton } from '../button/action-button.jsx';
import { Pagination } from '../pagination/Pagination.jsx';
import { useState } from 'react';
import { useDebounce } from '../usedebounce.jsx';
import cx from '@src/cx.mjs';
import { Textbox } from '@src/repl/components/panel/SettingsTab.jsx';

export function ProjectLabel({ project } /* : { pattern: Tables<'code'> } */) {
  /*const meta = useMemo(() => getProjectMetadata(project), [project]);

  let title = meta.title;
  if (title == null) {
    const date = new Date(project.created_at);
    if (!isNaN(date)) {
      title = date.toLocaleDateString();
    } else {
      title = project.id || 'unnamed';
    }
  }

  const author = Array.isArray(meta.by) ? meta.by.join(',') : 'Anonymous';
  return <>{`${title} by ${author.slice(0, 100)}`.slice(0, 60)}</>;*/
  // TODO: use proper labeling
  return <>{`${project.id}`.slice(0, 60)}</>;
}

function ProjectButton({ showOutline, onClick, project, showHiglight }) {
  return (
    <a
      className={cx(
        'mr-4 hover:opacity-50 cursor-pointer block',
        showOutline && 'outline outline-1',
        showHiglight && 'ring-selection',
      )}
      onClick={onClick}
    >
      <ProjectLabel project={project} />
    </a>
  );
}

function ProjectButtons({ projects, activeProject, onClick, started }) {
  const viewingProjectData = useViewingProjectData();
  const viewingProjectID = viewingProjectData.id;
  return (
    <div className="p-2">
      {Object.values(projects)
        .reverse()
        .map((project) => {
          const id = project.id;
          return (
            <ProjectButton
              project={project}
              key={id}
              showHiglight={id === viewingProjectID}
              showOutline={id === activeProject && started}
              onClick={() => onClick(id)}
            />
          );
        })}
    </div>
  );
}
export function PatternLabel({ pattern, includeAuthor } /* : { pattern: Tables<'code'> } */) {
  const meta = useMemo(() => getMetadata(pattern.code), [pattern]);

  let title = meta.title;
  if (title == null) {
    const date = new Date(pattern.created_at);
    if (!isNaN(date)) {
      title = date.toLocaleDateString();
    } else {
      title = pattern.id || 'unnamed';
    }
  }

  const author = Array.isArray(meta.by) ? meta.by.join(',') : 'Anonymous';
  if(includeAuthor) { return <>{`${title} by ${author.slice(0, 100)}`.slice(0, 60)}</> }
  else { return <>{`${title}`.slice(0, 60)}</>; }
}

function PatternButton({ showOutline, onClick, pattern, showHiglight}) {
  return (
    <a
      className={cx(
        'mr-4 hover:opacity-50 cursor-pointer block',
        showOutline && 'outline outline-1',
        showHiglight && 'ring-selection',
      )}
      onClick={onClick}
    >
      <PatternLabel pattern={pattern} includeAuthor={true}/>
    </a>
  );
}

function PatternButtons({ patterns, activePattern, onClick, started }) {
  const viewingProjectData = useViewingProjectData();
  //console.log(userProject.getAll(useActiveProject()))
  const viewingPatternID = viewingProjectData?.activePattern?.id;

  return (
    <div className="p-2">
      {Object.values(patterns)
        .reverse()
        .map((pattern) => {
          const id = pattern.id;
          return (
            <PatternButton
              pattern={pattern}
              key={id}
              showHiglight={id === viewingPatternID}
              showOutline={id === activePattern && started}
              onClick={() => onClick(id)}
            />
          );
        })}
    </div>
  );
}

const updateCodeWindow = (context, projectData, reset = false) => {
  context.handleUpdate(projectData, reset);
};

export function ProjectsTab({ context }) {
  const [search, setSearch] = useState('');
  const [activeView, setActiveView] = useState('projects');
  const activeProject = useActiveProject();
  const viewingProjectData = useViewingProjectData();

  const { userProjects, patternAutoStart } = useSettings();
  const viewingProjectID = viewingProjectData?.id;

  const visiblePatterns = useMemo(() => {
    if (!viewingProjectID) { return [] };
    const projectPatterns = userProject.getProjectData(viewingProjectID).patterns;
    if (!search) {
      return projectPatterns;
    }
    return Object.fromEntries(
      Object.entries(projectPatterns).filter(([_key, pattern]) => {
        const meta = getMetadata(pattern.code);

        // Search for specific meta keys
        const searchLowercaseTrimmed = search.trim().toLowerCase();
        if (searchLowercaseTrimmed.includes(':')) {
          const [metaKey, metaSearch] = searchLowercaseTrimmed.split(/:\s*/);
          if (metaKey !== undefined && metaSearch !== undefined && metaKey in meta) {
            const metaValues = meta[metaKey];
            if (Array.isArray(metaValues)) {
              return metaValues.some((metaValue) => metaValue.toLowerCase().includes(metaSearch));
            } else if (typeof metaValues === 'string') {
              return metaValues.toLowerCase().includes(metaSearch);
            } else {
              return false;
            }
          }
        }
        const title = meta.title ? meta.title : 'unnamed';
        const authors = meta.by ? meta.by : ['anonymous'];
        const tags = meta.tag ? meta.tag : [];
        return (
          title.toLowerCase().includes(searchLowercaseTrimmed) ||
          authors.some((author) => author.toLowerCase().includes(searchLowercaseTrimmed)) ||
          tags.some((tag) => tag.toLowerCase().includes(searchLowercaseTrimmed))
        );
      }),
    );
  }, [search, viewingProjectData]);

  const visibleProjects = useMemo(() => {
    return userProjects // TODO: implement search
  }, [search, userProjects]);

  const importRef = useRef();
  return (
    <div className="w-full h-full text-foreground flex flex-col overflow-hidden">
      <Textbox className="w-full border-0" placeholder="Search..." value={search} onChange={setSearch} />
      <div className="px-2 shrink-0 h-8 space-x-4 flex max-w-full overflow-x-auto border-y border-muted">
        <ActionButton
          label="projects"
          onClick={() => {
            setActiveView("projects")
          }}
        />
        <ActionButton
          label="patterns"
          onClick={() => {
            setActiveView("patterns")
          }}
        />
      </div>
      <div className="px-2 shrink-0 h-8 space-x-4 flex max-w-full overflow-x-auto border-y border-muted">
        <ActionButton
          label="new"
          onClick={() => {
            if (activeView == "projects"){
              context.saveChanges();
              const { data } = userProject.createAndAddToDB();
              updateCodeWindow(context, data);
            }
            else {
              context.saveChanges();
              const { data } = userProject.addPattern(activeProject);
              updateCodeWindow(context, data);
            }
          }}
        />
        <ActionButton
          label="duplicate"
          onClick={() => {
            context.saveChanges();
            const { data } = userProject.duplicate(viewingProjectData);
            updateCodeWindow(context, data);
          }}
        />
        <ActionButton
          label="delete"
          onClick={() => {
            if (activeView == "projects"){
              const { data } = userProject.delete(viewingProjectID);
              updateCodeWindow(context, data);
            }
            else {
              const { data } = userProject.deletePattern(activeProject, viewingProjectData?.activePattern?.id);
              updateCodeWindow(context, data);
            }
          }}
        />
        <input
          ref={importRef}
          style={{ display: 'none' }}
          type="file"
          multiple
          accept="text/plain,text/x-markdown,application/json"
          onChange={(e) => importProjects(e.target.files)}
        />
        <ActionButton label="import" onClick={() => importRef.current.click()} />
        <ActionButton label="export" onClick={exportProjects} />

        <ActionButton
          label="delete-all"
          onClick={() => {
            const { data } = userProject.clearAll();
            updateCodeWindow(context, data);
          }}
        />
      </div>
      
      {/* bg-background */}
      {/* {patternFilter === projectFilterName.user && ( */}
      {activeView == "projects" ? (
        <div>
          <p>projects:</p>
          <ProjectButtons
            onClick={(id) => {
              context.saveChanges();
              setActiveProject(id);
              updateCodeWindow(context, { ...userProject.getProjectData(id), collection: userProject.collection }, patternAutoStart);

              if (context.started && activeProject === id) {
                context.handleEvaluate();
              }
            }}
            projects={visibleProjects}
            started={context.started}
            activeProject={activeProject}
            viewingProjectID={viewingProjectID}
          />
        </div>
      ) : (
        <div>
          <p>patterns:</p>
          <PatternButtons
            onClick={(id) => {
              context.saveChanges();
              const { data } = userProject.setActivePattern(activeProject, id);
              updateCodeWindow(context, data);
              /*if (context.started && activeProject.activePattern === id) {
                context.handleEvaluate();
              }*/
            }}
            patterns={visiblePatterns}
            started={context.started}
            activePattern={userProject.getProjectData(activeProject)?.activePattern}
            viewingProjectID={viewingProjectID}
          />
        </div>
      )}
      {/* )} */}
    </div>
  );
}

function ProjectPageWithPagination({ patterns, patternOnClick, context, paginationOnChange, initialPage }) {
  const [page, setPage] = useState(initialPage);
  const debouncedPageChange = useDebounce(() => {
    paginationOnChange(page);
  });

  const onPageChange = (pageNum) => {
    setPage(pageNum);
    debouncedPageChange();
  };

  const activeProject = useActiveProject();
  return (
    <div className="flex flex-grow flex-col  h-full overflow-hidden justify-between">
      <div className="overflow-auto flex flex-col flex-grow bg-background p-2 rounded-md ">
        <ProjectButtons
          onClick={(id) => patternOnClick(id)}
          started={context.started}
          projects={projects}
          activeProject={activeProject}
        />
      </div>
      <div className="flex items-center gap-2 py-2">
        <label htmlFor="pattern pagination">Page</label>
        <Pagination id="pattern pagination" currPage={page} onPageChange={onPageChange} />
      </div>
    </div>
  );
}

let featuredPageNum = 1;
function FeaturedProjects({ context }) {
  const examplePatterns = useExamplePatterns();
  const collections = examplePatterns.collections;
  const patterns = collections.get(projectFilterName.featured);
  const { patternAutoStart } = useSettings();
  return (
    <ProjectPageWithPagination
      patterns={patterns}
      context={context}
      initialPage={featuredPageNum}
      patternOnClick={(id) => {
        updateCodeWindow(context, { ...patterns[id], collection: projectFilterName.featured }, patternAutoStart);
      }}
      paginationOnChange={async (pageNum) => {
        await loadAndSetFeaturedProjects(pageNum - 1);
        featuredPageNum = pageNum;
      }}
    />
  );
}

let latestPageNum = 1;
function LatestPatterns({ context }) {
  const examplePatterns = useExamplePatterns();
  const collections = examplePatterns.collections;
  const patterns = collections.get(projectFilterName.public);
  const { patternAutoStart } = useSettings();
  return (
    <ProjectPageWithPagination
      patterns={patterns}
      context={context}
      initialPage={latestPageNum}
      patternOnClick={(id) => {
        updateCodeWindow(context, { ...patterns[id], collection: projectFilterName.public }, patternAutoStart);
      }}
      paginationOnChange={async (pageNum) => {
        await loadAndSetPublicPatterns(pageNum - 1);
        latestPageNum = pageNum;
      }}
    />
  );
}

function PublicProjects({ context }) {
  const { patternFilter } = useSettings();
  if (patternFilter === projectFilterName.featured) {
    return <FeaturedPatterns context={context} />;
  }
  return <LatestPatterns context={context} />;
}
