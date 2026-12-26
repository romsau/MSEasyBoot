use tempfile::TempDir;
use zip::{ZipWriter, write::SimpleFileOptions};

use super::*;

const INDEX_ENTRY: &[u8] = b"PK\x01\x02";
const FLAGS_OFFSET: usize = 8;
const FULL_SIZE_OFFSET: usize = 24;

const ENCRYPTED_FLAG: u8 = 1;

fn zip_with(fill_zip: impl FnOnce(&mut ZipWriter<File>)) -> (TempDir, PathBuf) {
    let folder = TempDir::new().unwrap();
    let path = folder.path().join("os.zip");
    let mut zip = ZipWriter::new(File::create(&path).unwrap());
    fill_zip(&mut zip);
    zip.finish().unwrap();
    (folder, path)
}

fn stored() -> SimpleFileOptions {
    SimpleFileOptions::default().compression_method(zip::CompressionMethod::Stored)
}

fn zip_of(files: &[(&str, &str)]) -> (TempDir, PathBuf) {
    zip_with(|zip| {
        for (name, content) in files {
            zip.start_file(*name, stored()).unwrap();
            zip.write_all(content.as_bytes()).unwrap();
        }
    })
}

fn altered_archive(change_bytes: impl FnOnce(&mut Vec<u8>)) -> (TempDir, Archive) {
    let (folder, path) = zip_of(&[("autorun/autorun.json", "contenu")]);
    let mut bytes = fs::read(&path).unwrap();
    change_bytes(&mut bytes);
    fs::write(&path, bytes).unwrap();
    (folder, Archive::open(&path, "OS").unwrap())
}

fn offset_of(bytes: &[u8], wanted: &[u8]) -> usize {
    bytes
        .windows(wanted.len())
        .position(|window| window == wanted)
        .unwrap()
}

fn first_planned_file(archive: &Archive) -> PlannedFile {
    archive.plan_autorun(Path::new("os")).unwrap().remove(0)
}

fn refusal_detail<Success>(result: Result<Success, InstallError>) -> String {
    match result {
        Err(InstallError::BadArchive { name, detail }) => {
            assert_eq!(name, "OS");
            detail
        }
        Err(other) => panic!("autre erreur : {other}"),
        Ok(_) => panic!("accepté"),
    }
}

fn assert_refused(archive: &mut Archive, reason: &str) {
    let card = TempDir::new().unwrap();
    let cancellation = CancellationToken::new();
    let file = first_planned_file(archive);
    let checked = refusal_detail(archive.check(&file, &cancellation));
    let copied = refusal_detail(archive.extract(&file, card.path(), &cancellation, &mut |_| {}));
    for detail in [checked, copied] {
        assert!(detail.contains(reason), "{detail}");
    }
}

#[test]
fn copies_and_reads_back_a_file() {
    let (_folder, mut archive) = altered_archive(|_| {});
    let card = TempDir::new().unwrap();
    let cancellation = CancellationToken::new();
    let file = first_planned_file(&archive);
    archive.check(&file, &cancellation).unwrap();
    let mut counted_bytes = 0;
    archive
        .extract(&file, card.path(), &cancellation, &mut |bytes| {
            counted_bytes += bytes;
        })
        .unwrap();
    let copied = fs::read(card.path().join("os/autorun/autorun.json")).unwrap();
    assert_eq!(copied, b"contenu");
    assert_eq!(counted_bytes, 2 * file.bytes);
}

#[test]
fn refuses_what_is_not_a_zip() {
    let folder = TempDir::new().unwrap();
    let path = folder.path().join("os.zip");
    assert!(matches!(
        Archive::open(&path, "OS"),
        Err(InstallError::Computer { .. })
    ));
    fs::write(&path, "<html>page web</html>").unwrap();
    refusal_detail(Archive::open(&path, "OS"));
}

#[test]
fn refuses_a_zip_whose_index_points_nowhere() {
    let (_folder, path) = zip_of(&[("autorun/autorun.json", "contenu")]);
    let mut bytes = fs::read(&path).unwrap();
    bytes[..4].copy_from_slice(b"XXXX");
    fs::write(&path, bytes).unwrap();
    refusal_detail(Archive::open(&path, "OS"));
}

#[test]
fn refuses_a_link_and_any_path_leaving_the_folder() {
    let (_folder, path) = zip_with(|zip| {
        zip.add_symlink("autorun/lien", "/etc/passwd", stored())
            .unwrap();
    });
    assert!(refusal_detail(Archive::open(&path, "OS")).contains("autorun/lien"));

    for name in [
        "../autorun.sh",
        "autorun/../../autorun.sh",
        "/etc/passwd",
        r"autorun\..\app",
        "C:/app",
        "autorun/app:flux",
        "autorun/app.",
        "autorun /app",
        "autorun/a\u{7}pp",
        "autorun/aux",
        "autorun/Nul.txt",
        "CON /app",
        "autorun/com1.tar.gz",
        "autorun/LPT²",
    ] {
        assert!(!is_safe(name), "{name:?}");
    }
    for name in [
        "autorun/MPC Sample/app.v1",
        "autorun/console",
        "com10",
        "auxiliaire.sh",
    ] {
        assert!(is_safe(name), "{name:?}");
    }

    let (_folder, path) = zip_of(&[("../autorun.sh", "x")]);
    assert!(refusal_detail(Archive::open(&path, "OS")).contains("chemin refusé"));
}

#[test]
fn ignores_folders_and_what_macos_adds() {
    let (_folder, path) = zip_with(|zip| {
        zip.add_directory("autorun/", stored()).unwrap();
        for name in [
            "autorun/autorun.json",
            "autorun/._app",
            "autorun/.DS_Store",
            "__MACOSX/autorun/autorun.json",
        ] {
            zip.start_file(name, stored()).unwrap();
        }
    });
    let archive = Archive::open(&path, "OS").unwrap();
    let files: Vec<_> = archive.files.iter().map(|(_, path, _)| path).collect();
    assert_eq!(files, ["autorun/autorun.json"]);
}

#[test]
fn needs_an_autorun_folder_but_not_for_the_second_zip() {
    let (_folder, path) = zip_of(&[("MPC600S/stems/a.bin", "x"), ("Manual.pdf", "x")]);
    let archive = Archive::open(&path, "OS").unwrap();
    assert!(refusal_detail(archive.plan_autorun(Path::new("os"))).contains("autorun"));
    let files = archive.plan_folders(&["MPC600S"], Path::new("root"));
    let destinations: Vec<_> = files
        .iter()
        .map(|file| file.destination.as_path())
        .collect();
    assert_eq!(destinations, [Path::new("root/MPC600S/stems/a.bin")]);
}

#[test]
fn takes_the_shallowest_autorun_folder() {
    let (_folder, path) = zip_of(&[
        ("Os-1/autorun/backup/autorun/autorun.json", "x"),
        ("Os-1/autorun/autorun.json", "x"),
        ("Os-1/autorun.sh", "x"),
        ("Os-1/README.md", "x"),
    ]);
    let archive = Archive::open(&path, "OS").unwrap();
    let files = archive.plan_autorun(Path::new("os")).unwrap();
    let destinations: Vec<_> = files
        .iter()
        .map(|file| file.destination.to_str().unwrap())
        .collect();
    assert_eq!(
        destinations
            .iter()
            .map(|destination| destination.replace('\\', "/"))
            .collect::<Vec<_>>(),
        [
            "os/autorun/backup/autorun/autorun.json",
            "os/autorun/autorun.json",
            "os/autorun.sh"
        ]
    );
}

#[test]
fn refuses_a_damaged_content() {
    let (_folder, mut archive) = altered_archive(|bytes| {
        let offset = offset_of(bytes, b"contenu");
        bytes[offset] ^= 0xff;
    });
    assert_refused(&mut archive, "checksum");
}

#[test]
fn refuses_a_content_larger_than_announced() {
    let (_folder, mut archive) = altered_archive(|bytes| {
        let offset = offset_of(bytes, INDEX_ENTRY) + FULL_SIZE_OFFSET;
        bytes[offset] = 3;
    });
    assert_eq!(first_planned_file(&archive).bytes, 3);
    assert_refused(&mut archive, "larger than its declared");
}

#[test]
fn refuses_a_file_protected_by_a_password() {
    let (_folder, mut archive) = altered_archive(|bytes| {
        bytes[6] |= ENCRYPTED_FLAG;
        let offset = offset_of(bytes, INDEX_ENTRY) + FLAGS_OFFSET;
        bytes[offset] |= ENCRYPTED_FLAG;
    });
    assert_refused(&mut archive, "assword");
}

#[test]
fn stops_as_soon_as_it_is_cancelled() {
    let (_folder, mut archive) = altered_archive(|_| {});
    let card = TempDir::new().unwrap();
    let file = first_planned_file(&archive);

    let cancellation = CancellationToken::new();
    let mut counted_bytes = 0;
    let copied = archive.extract(&file, card.path(), &cancellation, &mut |bytes| {
        counted_bytes += bytes;
        cancellation.cancel();
    });
    assert!(matches!(copied, Err(InstallError::Cancelled)));
    assert_eq!(counted_bytes, file.bytes);

    let cancellation = CancellationToken::new();
    let mut calls = 0;
    let copied = archive.extract(&file, card.path(), &cancellation, &mut |_| {
        calls += 1;
        if calls == 2 {
            cancellation.cancel();
        }
    });
    assert!(matches!(copied, Err(InstallError::Cancelled)));

    let checked = archive.check(&file, &cancellation);
    assert!(matches!(checked, Err(InstallError::Cancelled)));
}

#[test]
fn notices_a_card_that_gives_back_something_else() {
    let (_folder, mut archive) = altered_archive(|_| {});
    let card = TempDir::new().unwrap();
    let file = first_planned_file(&archive);
    let path = card.path().join(&file.destination);
    let mut calls = 0;
    let copied = archive.extract(&file, card.path(), &CancellationToken::new(), &mut |_| {
        calls += 1;
        if calls == 1 {
            fs::remove_file(&path).unwrap();
            fs::write(&path, "CONTENU").unwrap();
        }
    });
    assert!(matches!(copied, Err(InstallError::VerifyFailed)));
}

#[test]
fn reports_a_place_it_cannot_write_to() {
    let (_folder, mut archive) = altered_archive(|_| {});
    let file = first_planned_file(&archive);
    let cancellation = CancellationToken::new();

    let card = TempDir::new().unwrap();
    fs::write(card.path().join("os"), "un fichier").unwrap();
    let copied = archive.extract(&file, card.path(), &cancellation, &mut |_| {});
    assert!(matches!(copied, Err(InstallError::CardFailure { .. })));

    let card = TempDir::new().unwrap();
    fs::create_dir_all(card.path().join(&file.destination)).unwrap();
    let copied = archive.extract(&file, card.path(), &cancellation, &mut |_| {});
    assert!(copied.is_err());
}

#[test]
fn refuses_two_paths_the_card_could_not_tell_apart() {
    let (_folder, path) = zip_of(&[("autorun/App", "a"), ("Autorun/aPP", "b")]);
    assert!(refusal_detail(Archive::open(&path, "OS")).contains("en double"));
}
