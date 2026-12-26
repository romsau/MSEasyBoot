use std::io;

use serde::Serialize;

#[derive(Debug, thiserror::Error, Serialize)]
#[serde(tag = "code", rename_all = "camelCase")]
pub(crate) enum InstallError {
    #[error("annulée")]
    Cancelled,
    #[error("une installation est déjà en cours")]
    Busy,
    #[error("système inconnu")]
    UnknownSystem,
    #[error("réseau : {detail}")]
    Network { detail: String },
    #[error("{name} : fichier téléchargé différent de celui de l'auteur")]
    CorruptDownload { name: String },
    #[error("{name} : contenu inattendu ({detail})")]
    BadArchive { name: String, detail: String },
    #[error("carte absente")]
    CardGone,
    #[error("carte refusée")]
    CardRejected,
    #[error("carte verrouillée")]
    CardLocked,
    #[error("pas assez de place sur la carte")]
    CardFull,
    #[error("pas assez de place sur l'ordinateur")]
    ComputerFull,
    #[error("accès à la carte refusé")]
    AccessDenied,
    #[error("relecture différente de ce qui a été écrit")]
    VerifyFailed,
    #[error("mise en place interrompue : {detail}")]
    Interrupted { detail: String },
    #[error("ordinateur : {detail}")]
    Computer { detail: String },
    #[error("carte : {detail}")]
    CardFailure { detail: String },
}

impl From<reqwest::Error> for InstallError {
    fn from(error: reqwest::Error) -> Self {
        Self::Network {
            detail: error.to_string(),
        }
    }
}

impl From<io::Error> for InstallError {
    fn from(error: io::Error) -> Self {
        match error.kind() {
            io::ErrorKind::StorageFull => Self::CardFull,
            io::ErrorKind::PermissionDenied => Self::AccessDenied,
            io::ErrorKind::ReadOnlyFilesystem => Self::CardLocked,
            _ => Self::CardFailure {
                detail: error.to_string(),
            },
        }
    }
}
