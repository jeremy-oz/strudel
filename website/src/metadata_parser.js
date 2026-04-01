const ALLOW_MANY_PATTERN = ['by', 'url', 'genre', 'license', 'tag'];
const ALLOW_MANY_PROJECT = ['title', ...ALLOW_MANY_PATTERN];

function addTag(tags, tag, tag_value, allow_many_filter){
  if (allow_many_filter.includes(tag)) {
    let tag_list = tag_value;
    if(!Array.isArray(tag_value)){
      tag_list = tag_value
        .split(/[,\n]/)
        .map((t) => t.trim())
        .filter((t) => t !== '');
    }
    tags[tag] = tag in tags ? tags[tag].concat(tag_list) : tag_list;
    tags[tag] = [...new Set(tags[tag])];
  } else {
    tag_value = tag_value.replaceAll(/\s+/g, ' ');
    tags[tag] = tag in tags ? tags[tag] + ' ' + tag_value : tag_value;
  }
}

export function getMetadata(raw_code) {
  if (raw_code == null) {
    console.error('could not extract metadata from missing pattern code');
    raw_code = '';
  }
  const comment_regexp = /\/\*([\s\S]*?)\*\/|\/\/(.*)$/gm;
  const comments = [...raw_code.matchAll(comment_regexp)].map((c) => (c[1] || c[2] || '').trim());
  const tags = {};

  const [prefix, title] = (comments[0] || '').split('"');
  if (prefix.trim() === '' && title !== undefined) {
    tags['title'] = title;
  }

  for (const comment of comments) {
    const tag_matches = comment.split('@').slice(1);
    for (const tag_match of tag_matches) {
      let [tag, tag_value] = tag_match.split(/ (.*)/s);
      tag = tag.trim();
      tag_value = (tag_value || '').replaceAll(/ +/g, ' ').trim();

      addTag(tags, tag, tag_value, ALLOW_MANY_PATTERN);
    }
  }

  return tags;
}

export function getProjectMetadata(project) {
  let tags = {}
  Object.values(project.patterns).filter((pat) => pat.id != "compiled").forEach((pattern) => {
    const newTags = getMetadata(pattern.code);
    Object.entries(newTags).forEach(([tag, tag_value]) => {
      addTag(tags, tag, tag_value, ALLOW_MANY_PROJECT);
    });
  });
  return tags;
}

