// Only CLI entry points format errors. Imported report functions still throw.
function diagnostic(error) {
  switch (error.code) {
    case 'EEXIST':
      return 'Output file already exists. Choose a new filename.';
    case 'ENOENT':
    case 'ENOTDIR':
      return 'File or folder not found. Check the input and output paths.';
    case 'EISDIR':
      return 'Expected a file. Check the input and output paths.';
    case 'EACCES':
    case 'EPERM':
    case 'EROFS':
      return 'Access denied. Check file permissions and the output folder.';
    case 'ENOSPC':
      return 'Insufficient disk space. Check the output folder.';
    default:
      // Filesystem errors can include private paths. Validation messages
      // use fixed text, known column names and validated date ranges.
      return error.code
        ? 'Could not process the files. Check the paths.'
        : error.message;
  }
}

export function runCli(command) {
  try {
    command();
  } catch (error) {
    console.error(diagnostic(error));
    process.exitCode = 1;
  }
}
