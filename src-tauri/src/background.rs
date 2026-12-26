use crate::error::InstallError;

pub(crate) async fn blocking<Output: Send + 'static>(
    blocking_work: impl FnOnce() -> Result<Output, InstallError> + Send + 'static,
) -> Result<Output, InstallError> {
    tauri::async_runtime::spawn_blocking(blocking_work)
        .await
        .unwrap_or_else(|error| {
            Err(InstallError::Computer {
                detail: error.to_string(),
            })
        })
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn a_crash_in_the_work_is_an_error() {
        let work = blocking(|| -> Result<(), InstallError> { panic!("voulu par le test") });
        let result = tauri::async_runtime::block_on(work);
        assert!(matches!(result, Err(InstallError::Computer { .. })));
    }
}
